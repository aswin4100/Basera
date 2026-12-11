const mongoose = require("mongoose");
const Review = require("./review");
const User = require("./user");

const LISTING_CATEGORIES = [
    "Trending",
    "Rooms",
    "Iconic Cities",
    "Mountains",
    "Castles",
    "Pools",
    "Camping",
    "Farms",
    "Arctic",
    "Beach",
];

const aiReviewSummarySchema = new mongoose.Schema(
    {
        pros: {
            type: [String],
            default: [],
        },
        cons: {
            type: [String],
            default: [],
        },
        vibe: {
            type: String,
            default: "",
        },
        reviewCountAtGeneration: {
            type: Number,
            required: true,
        },
        updatedAt: {
            type: Date,
            default: Date.now,
        },
    },
    { _id: false }
);

const listingSchema = new mongoose.Schema({
    title: {
        type: String,
    },
    description: {
        type: String,
    },
    image: {
        url: String,
        filename: String,
    },
    price: {
        type: Number,
    },
    location: {
        type: String,
    },
    country: {
        type: String,
    },
    category: {
        type: String,
        enum: LISTING_CATEGORIES,
        default: "Trending",
    },
    maxGuests: {
        type: Number,
        default: 2,
        min: 1,
    },
    aiReviewSummary: {
        type: aiReviewSummarySchema,
        default: null,
    },
    embedding: {
        type: [Number],
        select: false,
    },
    geometry: {
        type: {
            type: String,
            enum: ["Point"],
            required: true,
        },
        coordinates: {
            type: [Number],
            required: true,
        },
    },
    reviews: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Review",
        },
    ],
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
    },
});

listingSchema.index({ title: "text", location: "text", country: "text" });
listingSchema.index({ category: 1, price: 1 });

listingSchema.post("findOneAndDelete", async (listing) => {
    if (listing) {
        await Review.deleteMany({ _id: { $in: listing.reviews } });
    }
});

const Listing = mongoose.model("Listing", listingSchema);

module.exports = Listing;
module.exports.LISTING_CATEGORIES = LISTING_CATEGORIES;
