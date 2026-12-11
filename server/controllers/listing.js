const mongoose = require("mongoose");
const { Type } = require("@google/genai");
const Listing = require("../models/listing");
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");
const {
    getGenAIClient,
    buildListingEmbeddingText,
    generateEmbedding,
} = require("../utils/aiHelpers");

const DEFAULT_IMAGE = {
    url: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=60",
    filename: "default-listing",
};

const INSIGHTS_SCHEMA = {
    type: Type.OBJECT,
    properties: {
        pros: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Key strengths and highlights mentioned by guests",
        },
        cons: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Common drawbacks or complaints mentioned by guests",
        },
        vibe: {
            type: Type.STRING,
            description: "Concise 1-2 sentence summary of the property's overall vibe",
        },
    },
    required: ["pros", "cons", "vibe"],
};

function getGeocodingClient() {
    const mapToken = process.env.MAP_TOKEN;
    if (!mapToken) {
        return null;
    }
    return mbxGeocoding({ accessToken: mapToken });
}

function sanitizeListingResponse(listingDoc) {
    const obj = listingDoc.toObject ? listingDoc.toObject() : { ...listingDoc };
    delete obj.embedding;
    return obj;
}

module.exports.index = async (req, res) => {
    const {
        search,
        category,
        minPrice,
        maxPrice,
        guests,
        page = 1,
        limit = 12,
    } = req.query;

    const filter = {};

    if (search && search.trim()) {
        filter.$text = { $search: search.trim() };
    }

    if (category && category.trim() && category.trim().toLowerCase() !== "all") {
        filter.category = category.trim();
    }

    const priceFilter = {};
    if (minPrice !== undefined && minPrice !== "" && !Number.isNaN(Number(minPrice))) {
        priceFilter.$gte = Number(minPrice);
    }
    if (maxPrice !== undefined && maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
        priceFilter.$lte = Number(maxPrice);
    }
    if (Object.keys(priceFilter).length > 0) {
        filter.price = priceFilter;
    }

    if (guests !== undefined && guests !== "" && !Number.isNaN(Number(guests))) {
        filter.maxGuests = { $gte: Math.max(1, Number(guests)) };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    let query = Listing.find(filter).populate("owner", "username email");
    if (filter.$text) {
        query = query.sort({ score: { $meta: "textScore" } });
    }

    const [listings, total] = await Promise.all([
        query.skip(skip).limit(limitNum),
        Listing.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum);

    return res.status(200).json({
        listings,
        total,
        page: pageNum,
        totalPages,
    });
};

module.exports.show = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: "Listing not found" });
    }

    const listing = await Listing.findById(id)
        .populate("owner", "username email")
        .populate({
            path: "reviews",
            populate: { path: "author", select: "username" },
        });

    if (!listing) {
        return res.status(404).json({ error: "Listing not found" });
    }

    return res.status(200).json({ listing });
};

module.exports.getInsights = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: "Listing not found" });
    }

    const listing = await Listing.findById(id).populate("reviews");
    if (!listing) {
        return res.status(404).json({ error: "Listing not found" });
    }

    if (!listing.reviews || listing.reviews.length < 2) {
        return res.status(200).json({
            message: "Not enough reviews for AI summary",
            summary: null,
        });
    }

    if (
        listing.aiReviewSummary &&
        listing.aiReviewSummary.reviewCountAtGeneration === listing.reviews.length
    ) {
        return res.status(200).json({
            summary: listing.aiReviewSummary,
            cached: true,
        });
    }

    const ai = getGenAIClient();
    if (!ai) {
        return res.status(503).json({
            error: "AI insights service is not configured",
        });
    }

    const formattedReviews = listing.reviews
        .map(
            (review, idx) =>
                `Review ${idx + 1} (${review.rating}/5): ${review.comment}`
        )
        .join("\n");

    const prompt = `Summarize the following guest reviews for the property "${listing.title}" in ${listing.location}, ${listing.country}.\nExtract concise pros, cons (or an empty array if none), and a brief overall vibe.\n\n${formattedReviews}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: INSIGHTS_SCHEMA,
            },
        });

        const parsed = JSON.parse(response.text);
        const summary = {
            pros: Array.isArray(parsed.pros) ? parsed.pros : [],
            cons: Array.isArray(parsed.cons) ? parsed.cons : [],
            vibe: typeof parsed.vibe === "string" ? parsed.vibe : "",
            reviewCountAtGeneration: listing.reviews.length,
            updatedAt: new Date(),
        };

        listing.aiReviewSummary = summary;
        await listing.save();

        return res.status(200).json({
            summary: listing.aiReviewSummary,
            cached: false,
        });
    } catch (err) {
        console.error("Gemini insights generation failed:", err.message);
        return res.status(502).json({
            error: "Failed to generate AI review insights",
        });
    }
};

module.exports.createListing = async (req, res) => {
    const data = req.body.listing || req.body;

    let image = DEFAULT_IMAGE;
    if (req.file) {
        image = { url: req.file.path, filename: req.file.filename };
    } else if (data.image && data.image.url) {
        image = {
            url: data.image.url,
            filename: data.image.filename || "listingimage",
        };
    }

    let coordinates = [0, 0];
    const geocodingClient = getGeocodingClient();
    if (geocodingClient) {
        const response = await geocodingClient
            .forwardGeocode({
                query: data.location,
                limit: 1,
            })
            .send();

        if (!response.body.features || response.body.features.length === 0) {
            return res.status(400).json({ error: "Location not found" });
        }
        coordinates = response.body.features[0].geometry.coordinates;
    }

    const newListing = new Listing({
        title: data.title,
        description: data.description,
        price: data.price,
        location: data.location,
        country: data.country,
        category: data.category || "Trending",
        maxGuests: data.maxGuests !== undefined ? Number(data.maxGuests) : 2,
        image,
        owner: req.user._id,
        geometry: {
            type: "Point",
            coordinates,
        },
    });

    try {
        const embeddingText = buildListingEmbeddingText(newListing);
        if (embeddingText) {
            newListing.embedding = await generateEmbedding(embeddingText);
        }
    } catch (err) {
        console.error("Embedding generation skipped on create:", err.message);
    }

    await newListing.save();
    await newListing.populate("owner", "username email");

    return res.status(201).json({ listing: sanitizeListingResponse(newListing) });
};

module.exports.updateListing = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: "Listing not found" });
    }

    const listing = await Listing.findById(id);
    if (!listing) {
        return res.status(404).json({ error: "Listing not found" });
    }

    if (!listing.owner || !listing.owner.equals(req.user._id)) {
        return res
            .status(403)
            .json({ error: "You don't have permission to edit this listing" });
    }

    const data = req.body.listing || req.body;
    const updatableFields = [
        "title",
        "description",
        "price",
        "location",
        "country",
        "category",
        "maxGuests",
    ];
    for (const field of updatableFields) {
        if (data[field] !== undefined) {
            listing[field] = data[field];
        }
    }

    if (data.location) {
        const geocodingClient = getGeocodingClient();
        if (geocodingClient) {
            const response = await geocodingClient
                .forwardGeocode({
                    query: data.location,
                    limit: 1,
                })
                .send();

            if (!response.body.features || response.body.features.length === 0) {
                return res.status(400).json({ error: "Location not found" });
            }

            listing.geometry = {
                type: "Point",
                coordinates: response.body.features[0].geometry.coordinates,
            };
        }
    }

    if (req.file) {
        listing.image = { url: req.file.path, filename: req.file.filename };
    } else if (data.image && data.image.url) {
        listing.image = {
            url: data.image.url,
            filename:
                data.image.filename ||
                (listing.image && listing.image.filename) ||
                "listingimage",
        };
    }

    const shouldRefreshEmbedding = [
        "title",
        "description",
        "location",
        "country",
        "category",
    ].some((field) => data[field] !== undefined);

    if (shouldRefreshEmbedding) {
        try {
            const embeddingText = buildListingEmbeddingText(listing);
            if (embeddingText) {
                listing.embedding = await generateEmbedding(embeddingText);
            }
        } catch (err) {
            console.error("Embedding regeneration skipped on update:", err.message);
        }
    }

    await listing.save();
    await listing.populate("owner", "username email");

    return res.status(200).json({ listing: sanitizeListingResponse(listing) });
};

module.exports.deleteListing = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: "Listing not found" });
    }

    const listing = await Listing.findById(id);
    if (!listing) {
        return res.status(404).json({ error: "Listing not found" });
    }

    if (!listing.owner || !listing.owner.equals(req.user._id)) {
        return res
            .status(403)
            .json({ error: "You don't have permission to delete this listing" });
    }

    await Listing.findByIdAndDelete(id);
    return res.status(200).json({ message: "Listing deleted successfully" });
};
