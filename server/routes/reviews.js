const express = require("express");
const router = express.Router({ mergeParams: true });
const ExpressError = require("../utils/ExpressError");
const wrapAsync = require("../utils/wrapAsync");
const { reviewSchema } = require("../schema.js");
const { isLoggedIn } = require("../middleware.js");
const reviewController = require("../controllers/reviews.js");

const validateReview = (req, res, next) => {
    const payload = req.body.review || req.body;
    const { error } = reviewSchema.validate(payload);
    if (error) {
        const message = error.details.map((el) => el.message).join(", ");
        return next(new ExpressError(400, message));
    }
    next();
};

router.post(
    "/",
    isLoggedIn,
    validateReview,
    wrapAsync(reviewController.createReview)
);
router.delete(
    "/:reviewId",
    isLoggedIn,
    wrapAsync(reviewController.deleteReview)
);

module.exports = router;
