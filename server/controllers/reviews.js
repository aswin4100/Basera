const mongoose = require("mongoose");
const Listing = require("../models/listing");
const Review = require("../models/review");

module.exports.createReview = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: "Listing not found" });
    }

    const listing = await Listing.findById(id);
    if (!listing) {
        return res.status(404).json({ error: "Listing not found" });
    }

    const data = req.body.review || req.body;
    const newReview = new Review({
        rating: data.rating,
        comment: data.comment,
        author: req.user._id,
    });

    listing.reviews.push(newReview);
    listing.aiReviewSummary = null;
    await newReview.save();
    await listing.save();
    await newReview.populate("author", "username");

    return res.status(201).json({ review: newReview });
};

module.exports.deleteReview = async (req, res) => {
    const { id, reviewId } = req.params;
    if (
        !mongoose.Types.ObjectId.isValid(id) ||
        !mongoose.Types.ObjectId.isValid(reviewId)
    ) {
        return res.status(404).json({ error: "Review not found" });
    }

    const review = await Review.findById(reviewId);
    if (!review) {
        return res.status(404).json({ error: "Review not found" });
    }

    if (!review.author || !review.author.equals(req.user._id)) {
        return res
            .status(403)
            .json({ error: "You don't have permission to delete this review" });
    }

    await Listing.findByIdAndUpdate(id, {
        $pull: { reviews: reviewId },
        $set: { aiReviewSummary: null },
    });
    await Review.findByIdAndDelete(reviewId);

    return res.status(200).json({ message: "Review deleted successfully" });
};
