const Listing = require("../models/listing");
const Review = require("../models/review");
module.exports.createReview = async(req,res)=>{
    let { id } = req.params;
    const Rev1 = new Review(req.body.review);
    Rev1.author = req.user._id;
    const List1 = await Listing.findById(id);
    // List1.reviews.push(req.body.review);
    List1.reviews.push(Rev1);
    await Rev1.save();
    await List1.save();
    console.log("Done correctly");
    res.redirect(`/listings/${id}`);
};
module.exports.deleteRoute = async(req,res)=>{
    let {id,reviewId} = req.params;
    await Listing.findByIdAndUpdate(id,{$pull: {reviews : reviewId}});
    await Review.findByIdAndDelete(reviewId);
    res.redirect(`/listings/${id}`);
}