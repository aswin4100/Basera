const express = require("express");
const router = express.Router({ mergeParams : true});
const ExpressError = require("../utils/ExpressError");
const { listingSchema,reviewSchema } = require("../schema.js");
const Listing = require("../models/listing");
const Review = require("../models/review.js");
const reviewController = require("../controllers/reviews.js"); 
function wrapAsync(fun){
    return function(req,res,next){
        fun(req,res,next).catch((err)=>{
            next(err);
        })
    }
}
const validateReview = (req,res,next) => {
    const { error } = reviewSchema.validate(req.body);

    if(error){
        throw new ExpressError(400,error);
    }

    next();
};
router.post("/",validateReview,reviewController.createReview);
router.delete("/:reviewId",wrapAsync(reviewController.deleteRoute));
module.exports = router;