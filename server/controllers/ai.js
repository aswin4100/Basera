const mongoose = require("mongoose");
const Listing = require("../models/listing");
const Booking = require("../models/booking");
const {
    getGenAIClient,
    generateEmbedding,
    cosineSimilarity,
} = require("../utils/aiHelpers");

const MAX_TOOL_ITERATIONS = 4;

function buildConciergeSystemInstruction() {
    const todayISO = new Date().toISOString().split("T")[0];
    return [
        `Today's date is ${todayISO} (UTC).`,
        'Use today\'s date to accurately resolve relative dates like "today", "tomorrow", or "next weekend" into YYYY-MM-DD checkIn and checkOut dates.',
        "You are Basera's helpful, concise AI trip concierge for a property booking platform.",
        "Always use the provided tools to search listings, check date availability, and inspect guest reviews.",
        "Never invent or hallucinate properties, prices, IDs, or availability.",
        "When recommending properties, mention their title, location, price per night, and relevant highlights grounded strictly in tool results.",
        "Always format all prices in Indian Rupees (₹) rather than dollars ($), e.g., ₹2,500/night.",
        "If no matching properties are found, clearly let the user know and suggest adjusting their filters.",
    ].join(" ");
}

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

        let parts = null;
        if (Array.isArray(item.parts) && item.parts.length > 0) {
            const validParts = item.parts.filter(
                (p) => p && typeof p === "object"
            );
            if (validParts.length > 0) {
                parts = validParts;
            }
        } else {
            const text =
                typeof item.content === "string"
                    ? item.content
                    : typeof item.text === "string"
                    ? item.text
                    : "";
            if (text.trim()) {
                parts = [{ text: text.trim() }];
            }
        }

        if (!parts) {
            continue;
        }

        const prev = normalized[normalized.length - 1];
        if (prev && prev.role === role) {
            prev.parts.push(...parts);
        } else {
            normalized.push({ role, parts });
        }
    }

    // Gemini multi-turn conversations must begin with a user role
    while (normalized.length > 0 && normalized[0].role !== "user") {
        normalized.shift();
    }

    return normalized;
}

async function executeSearchListings(args, collectedListings) {
    const safeArgs = args && typeof args === "object" ? args : {};
    const filter = {};

    if (typeof safeArgs.location === "string" && safeArgs.location.trim()) {
        filter.location = new RegExp(escapeRegex(safeArgs.location.trim()), "i");
    }
    if (typeof safeArgs.country === "string" && safeArgs.country.trim()) {
        filter.country = new RegExp(escapeRegex(safeArgs.country.trim()), "i");
    }
    if (typeof safeArgs.category === "string" && safeArgs.category.trim()) {
        filter.category = new RegExp(
            `^${escapeRegex(safeArgs.category.trim())}$`,
            "i"
        );
    }
    if (
        safeArgs.maxPrice !== undefined &&
        safeArgs.maxPrice !== null &&
        safeArgs.maxPrice !== "" &&
        Number.isFinite(Number(safeArgs.maxPrice))
    ) {
        filter.price = { $lte: Number(safeArgs.maxPrice) };
    }
    if (
        safeArgs.minGuests !== undefined &&
        safeArgs.minGuests !== null &&
        safeArgs.minGuests !== "" &&
        Number.isFinite(Number(safeArgs.minGuests))
    ) {
        filter.maxGuests = { $gte: Math.max(1, Number(safeArgs.minGuests)) };
    }

    const docs = await Listing.find(filter)
        .select("_id title location country price category maxGuests image")
        .limit(5);

    const results = (docs || []).map((doc) => {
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

async function executeCheckAvailability(args, collectedListings) {
    const safeArgs = args && typeof args === "object" ? args : {};
    const { listingId, checkIn, checkOut } = safeArgs;
    if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
        return { available: false, error: "Invalid listingId" };
    }

    if (
        typeof checkIn !== "string" ||
        typeof checkOut !== "string" ||
        !checkIn.trim() ||
        !checkOut.trim()
    ) {
        return {
            available: false,
            error: "Invalid checkIn or checkOut dates. Please provide both dates in YYYY-MM-DD format.",
        };
    }

    const newCheckIn = new Date(checkIn.trim());
    const newCheckOut = new Date(checkOut.trim());
    if (
        Number.isNaN(newCheckIn.getTime()) ||
        Number.isNaN(newCheckOut.getTime()) ||
        newCheckOut <= newCheckIn
    ) {
        return {
            available: false,
            error: "Invalid checkIn or checkOut dates (checkOut must be after checkIn).",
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
                checkIn: c.checkIn
                    ? new Date(c.checkIn).toISOString().split("T")[0]
                    : null,
                checkOut: c.checkOut
                    ? new Date(c.checkOut).toISOString().split("T")[0]
                    : null,
            })),
        };
    }

    return { available: true };
}

async function executeGetListingReviews(args, collectedListings) {
    const safeArgs = args && typeof args === "object" ? args : {};
    const { listingId } = safeArgs;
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
    if (!functionCall || !functionCall.name) {
        return { error: "Missing tool name" };
    }

    try {
        const { name, args } = functionCall;
        switch (name) {
            case "searchListings":
                return await executeSearchListings(args, collectedListings);
            case "checkAvailability":
                return await executeCheckAvailability(args, collectedListings);
            case "getListingReviews":
                return await executeGetListingReviews(args, collectedListings);
            default:
                return { error: `Unknown tool: ${name}` };
        }
    } catch (err) {
        console.error(`Tool execution error (${functionCall.name}):`, err);
        return { error: err.message || "Tool execution failed" };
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

    const systemInstruction = buildConciergeSystemInstruction();
    const contents = normalizeHistory(history);
    const userMessagePart = { text: message.trim() };
    if (contents.length > 0 && contents[contents.length - 1].role === "user") {
        contents[contents.length - 1].parts.push(userMessagePart);
    } else {
        contents.push({ role: "user", parts: [userMessagePart] });
    }
    const collectedListings = new Map();

    try {
        for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration += 1) {
            const response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents,
                config: {
                    systemInstruction,
                    tools: CONCIERGE_TOOLS,
                },
            });

            const functionCalls = Array.isArray(response?.functionCalls)
                ? response.functionCalls
                : [];
            if (functionCalls.length === 0) {
                return res.status(200).json({
                    reply: response?.text || "",
                    listings: Array.from(collectedListings.values()),
                });
            }

            const modelContent = response?.candidates?.[0]?.content || {
                role: "model",
                parts: functionCalls.map((fc) => ({ functionCall: fc })),
            };
            contents.push(modelContent);

            const functionResponseParts = await Promise.all(
                functionCalls.map(async (fc) => {
                    const output = await executeToolCall(fc, collectedListings);
                    const functionResponse = {
                        name: fc.name || "unknown",
                        response: { output },
                    };
                    if (fc.id) {
                        functionResponse.id = fc.id;
                    }
                    return { functionResponse };
                })
            );

            contents.push({
                role: "user",
                parts: functionResponseParts,
            });
        }

        const finalResponse = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents,
            config: {
                systemInstruction,
            },
        });

        return res.status(200).json({
            reply: finalResponse?.text || "",
            listings: Array.from(collectedListings.values()),
        });
    } catch (err) {
        console.error("Concierge error:", err);
        return res.status(500).json({
            error: "AI concierge failed to process your request",
        });
    }
};
