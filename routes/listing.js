const express = require("express");
const router = express.Router();
const ExpressError = require("../utils/ExpressError");
const { listingSchema,reviewSchema } = require("../schema.js");
const Listing = require("../models/listing");
const Review = require("../models/review.js");
const { isLoggedIn } = require("../middleware.js");
const listingController = require("../controllers/listing.js");
const multer  = require('multer')
const {storage} = require("../cloudConfig.js");
const upload = multer({storage})

function wrapAsync(fun){
    return function(req,res,next){
        fun(req,res,next).catch((err)=>{
            next(err);
        })
    }
}
const validateListing = (req,res,next)=>{
    const { error } = listingSchema.validate(req.body);
    if(error){
        throw new ExpressError(400,error);
    }
    else{
        next();
    }
};
// console.log("index:", typeof listingController.index);
// console.log("newListing:", typeof listingController.newListing);
// console.log("show:", typeof listingController.show);
// console.log("updateListing:", typeof listingController.updateListing);
// console.log("edit:", typeof listingController.edit);
// console.log("deleteListing:", typeof listingController.deleteListing);
// console.log("showNewListing:", typeof listingController.showNewListing);
// console.log("isLoggedIn:", typeof isLoggedIn);
// console.log("validateListing:", typeof validateListing);
router.route("/")
.get(wrapAsync(listingController.index))
.post(upload.single('listing[image]'),validateListing,wrapAsync(listingController.showNewListing));
router.get("/new",isLoggedIn,listingController.newListing);
router.route("/:id")
.get(wrapAsync(listingController.show))
.put(wrapAsync(listingController.updateListing));
router.get("/:id/edit",isLoggedIn,wrapAsync(listingController.edit));
router.get("/:id/delete",isLoggedIn,wrapAsync(listingController.deleteListing));


module.exports = router;