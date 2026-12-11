const mongoose = require("mongoose");
const Listing = require("../models/listing");
const Booking = require("../models/booking");
const {
    getGenAIClient,
    generateEmbedding,
    cosineSimilarity,
} = require("../utils/aiHelpers");

const MAX_TOOL_ITERATIONS = 4;

const CONCIERGE_SYSTEM_INSTRUCTION = [
    "You are Basera's helpful, concise AI trip concierge for a property booking platform.",
    "Always use the provided tools to search listings, check date availability, and inspect guest reviews.",
    "Never invent or hallucinate properties, prices, IDs, or availability.",
    "When recommending properties, mention their title, location, price per night, and relevant highlights grounded strictly in tool results.",
    "If no matching properties are found, clearly let the user know and suggest adjusting their filters.",
].join(" ");

const CONCIERGE_TOOLS = [
    {
        functionDeclarations: [
            {
                name: "searchListings",
                description:
                    "Search Basera property listings by location, country, category, maximum nightly price, and minimum guest capacity.",
                parametersJsonSchema: {
                    type: "object",
                    properties: {
                        location: {
                            type: "string",
                            description: "City or area name, e.g. Malibu, Aspen, Florence",
                        },
                        country: {
                            type: "string",
                            description: "Country name, e.g. India, Italy, United States",
                        },
                        category: {
                            type: "string",
                            description:
                                "Listing category such as Trending, Rooms, Iconic Cities, Mountains, Castles, Pools, Camping, Farms, Arctic, or Beach",
                        },
                        maxPrice: {
                            type: "number",
                            description: "Maximum nightly price",
                        },
                        minGuests: {
                            type: "number",
                            description: "Minimum number of guests the property must accommodate",
                        },
                    },
                },
            },
            {
                name: "checkAvailability",
                description:
                    "Check whether a specific listing is available between checkIn and checkOut dates.",
                parametersJsonSchema: {
                    type: "object",
                    properties: {
                        listingId: {
                            type: "string",
                            description: "MongoDB ObjectId of the listing",
                        },
                        checkIn: {
                            type: "string",
                            description: "Check-in date in YYYY-MM-DD format",
                        },
                        checkOut: {
                            type: "string",
                            description: "Check-out date in YYYY-MM-DD format",
                        },
                    },
                    required: ["listingId", "checkIn", "checkOut"],
                },
            },
            {
                name: "getListingReviews",
                description:
                    "Get the cached AI review summary or latest guest reviews and ratings for a specific listing.",
                parametersJsonSchema: {
                    type: "object",
                    properties: {
                        listingId: {
                            type: "string",
                            description: "MongoDB ObjectId of the listing",
                        },
                    },
                    required: ["listingId"],
                },
            },
        ],
    },
];

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeHistory(history) {
    if (!Array.isArray(history)) {
        return [];
    }

    const normalized = [];
    for (const item of history) {
        if (!item || typeof item !== "object") {
            continue;
        }
        const role =
            item.role === "model" || item.role === "assistant" ? "model" : "user";

        if (Array.isArray(item.parts) && item.parts.length > 0) {
            normalized.push({ role, parts: item.parts });
            continue;
        }

        const text =
            typeof item.content === "string"
                ? item.content
                : typeof item.text === "string"
                ? item.text
                : "";
        if (text.trim()) {
            normalized.push({ role, parts: [{ text: text.trim() }] });
        }
    }

    return normalized;
}

async function executeSearchListings(args = {}, collectedListings) {
    const filter = {};

    if (typeof args.location === "string" && args.location.trim()) {
        filter.location = new RegExp(escapeRegex(args.location.trim()), "i");
    }
    if (typeof args.country === "string" && args.country.trim()) {
        filter.country = new RegExp(escapeRegex(args.country.trim()), "i");
    }
    if (typeof args.category === "string" && args.category.trim()) {
        filter.category = new RegExp(
            `^${escapeRegex(args.category.trim())}$`,
            "i"
        );
    }
    if (args.maxPrice !== undefined && !Number.isNaN(Number(args.maxPrice))) {
        filter.price = { $lte: Number(args.maxPrice) };
    }
    if (args.minGuests !== undefined && !Number.isNaN(Number(args.minGuests))) {
        filter.maxGuests = { $gte: Math.max(1, Number(args.minGuests)) };
    }

    const docs = await Listing.find(filter)
        .select("_id title location country price category maxGuests image")
        .limit(5);

    const results = docs.map((doc) => {
        const plain = doc.toObject();
        collectedListings.set(String(plain._id), plain);
        return {
            _id: String(plain._id),
            title: plain.title,
            location: plain.location,
            country: plain.country,
            price: plain.price,
            category: plain.category,
            maxGuests: plain.maxGuests,
        };
    });

    return { count: results.length, listings: results };
}

async function executeCheckAvailability(args = {}, collectedListings) {
    const { listingId, checkIn, checkOut } = args;
    if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
        return { available: false, error: "Invalid listingId" };
    }

    const newCheckIn = new Date(checkIn);
    const newCheckOut = new Date(checkOut);
    if (
        Number.isNaN(newCheckIn.getTime()) ||
        Number.isNaN(newCheckOut.getTime()) ||
        newCheckIn >= newCheckOut
    ) {
        return {
            available: false,
            error: "Invalid checkIn or checkOut dates (checkOut must be after checkIn)",
        };
    }

    const listing = await Listing.findById(listingId).select(
        "_id title location country price category maxGuests image"
    );
    if (!listing) {
        return { available: false, error: "Listing not found" };
    }
    collectedListings.set(String(listing._id), listing.toObject());

    const conflicts = await Booking.find({
        listing: listing._id,
        status: "confirmed",
        checkIn: { $lt: newCheckOut },
        checkOut: { $gt: newCheckIn },
    }).select("checkIn checkOut");

    if (conflicts.length > 0) {
        return {
            available: false,
            conflictDates: conflicts.map((c) => ({
                checkIn: c.checkIn.toISOString().split("T")[0],
                checkOut: c.checkOut.toISOString().split("T")[0],
            })),
        };
    }

    return { available: true };
}

async function executeGetListingReviews(args = {}, collectedListings) {
    const { listingId } = args;
    if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
        return { error: "Invalid listingId" };
    }

    const listing = await Listing.findById(listingId)
        .select("_id title location country price category maxGuests image aiReviewSummary reviews")
        .populate({
            path: "reviews",
            options: { sort: { createdAt: -1 }, limit: 5 },
            populate: { path: "author", select: "username" },
        });

    if (!listing) {
        return { error: "Listing not found" };
    }

    const plain = listing.toObject();
    const { reviews: _reviews, aiReviewSummary: _summary, ...cardFields } = plain;
    collectedListings.set(String(plain._id), cardFields);

    if (listing.aiReviewSummary) {
        return {
            listingId: String(listing._id),
            title: listing.title,
            aiReviewSummary: listing.aiReviewSummary,
        };
    }

    return {
        listingId: String(listing._id),
        title: listing.title,
        reviews: (listing.reviews || []).slice(0, 5).map((r) => ({
            rating: r.rating,
            comment: r.comment,
            author: (r.author && r.author.username) || "Guest",
        })),
    };
}

async function executeToolCall(functionCall, collectedListings) {
    const { name, args } = functionCall;
    switch (name) {
        case "searchListings":
            return executeSearchListings(args, collectedListings);
        case "checkAvailability":
            return executeCheckAvailability(args, collectedListings);
        case "getListingReviews":
            return executeGetListingReviews(args, collectedListings);
        default:
            return { error: `Unknown tool: ${name}` };
    }
}

module.exports.semanticSearch = async (req, res) => {
    const { query, limit = 6 } = req.body || {};

    if (!query || typeof query !== "string" || !query.trim()) {
        return res.status(400).json({ error: "Search query is required" });
    }

    const trimmedQuery = query.trim();
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 6));

    let queryEmbedding;
    try {
        queryEmbedding = await generateEmbedding(trimmedQuery);
    } catch (err) {
        const status = err.status === 503 ? 503 : 502;
        return res.status(status).json({
            error:
                status === 503
                    ? "AI search service is not configured"
                    : "Failed to generate search embedding",
        });
    }

    if (process.env.ATLAS_VECTOR_INDEX) {
        try {
            const vectorResults = await Listing.aggregate([
                {
                    $vectorSearch: {
                        index: process.env.ATLAS_VECTOR_INDEX,
                        path: "embedding",
                        queryVector: queryEmbedding,
                        numCandidates: Math.max(50, limitNum * 10),
                        limit: limitNum,
                    },
                },
                {
                    $project: {
                        embedding: 0,
                        similarityScore: { $meta: "vectorSearchScore" },
                    },
                },
            ]);

            if (vectorResults.length > 0) {
                return res.status(200).json({
                    query: trimmedQuery,
                    listings: vectorResults,
                });
            }
        } catch (err) {
            console.warn(
                "Atlas $vectorSearch unavailable, falling back to cosine similarity:",
                err.message
            );
        }
    }

    const candidates = await Listing.find({
        embedding: { $exists: true, $ne: [] },
    })
        .select("+embedding")
        .populate("owner", "username email");

    const ranked = candidates
        .filter(
            (listing) =>
                Array.isArray(listing.embedding) && listing.embedding.length > 0
        )
        .map((listing) => {
            const score = cosineSimilarity(queryEmbedding, listing.embedding);
            const obj = listing.toObject();
            delete obj.embedding;
            return {
                ...obj,
                similarityScore: Number(score.toFixed(6)),
            };
        })
        .sort((a, b) => b.similarityScore - a.similarityScore)
        .slice(0, limitNum);

    return res.status(200).json({
        query: trimmedQuery,
        listings: ranked,
    });
};

module.exports.concierge = async (req, res) => {
    const { message, history = [] } = req.body || {};

    if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({ error: "Message is required" });
    }

    const ai = getGenAIClient();
    if (!ai) {
        return res
            .status(503)
            .json({ error: "AI concierge service is not configured" });
    }

    const contents = [
        ...normalizeHistory(history),
        { role: "user", parts: [{ text: message.trim() }] },
    ];
    const collectedListings = new Map();

    try {
        for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration += 1) {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents,
                config: {
                    systemInstruction: CONCIERGE_SYSTEM_INSTRUCTION,
                    tools: CONCIERGE_TOOLS,
                },
            });

            const functionCalls = response.functionCalls;
            if (!functionCalls || functionCalls.length === 0) {
                return res.status(200).json({
                    reply: response.text || "",
                    listings: Array.from(collectedListings.values()),
                });
            }

            const modelContent = response.candidates?.[0]?.content || {
                role: "model",
                parts: functionCalls.map((fc) => ({ functionCall: fc })),
            };
            contents.push(modelContent);

            const functionResponseParts = await Promise.all(
                functionCalls.map(async (fc) => {
                    const output = await executeToolCall(fc, collectedListings);
                    return {
                        functionResponse: {
                            id: fc.id,
                            name: fc.name,
                            response: { output },
                        },
                    };
                })
            );

            contents.push({
                role: "user",
                parts: functionResponseParts,
            });
        }

        const finalResponse = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents,
            config: {
                systemInstruction: CONCIERGE_SYSTEM_INSTRUCTION,
            },
        });

        return res.status(200).json({
            reply: finalResponse.text || "",
            listings: Array.from(collectedListings.values()),
        });
    } catch (err) {
        console.error("Gemini concierge error:", err.message);
        return res.status(502).json({
            error: "AI concierge failed to process your request",
        });
    }
};
