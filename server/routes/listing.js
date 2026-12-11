const express = require("express");
const router = express.Router();
const multer = require("multer");
const ExpressError = require("../utils/ExpressError");
const wrapAsync = require("../utils/wrapAsync");
const { listingSchema } = require("../schema.js");
const { isLoggedIn } = require("../middleware.js");
const listingController = require("../controllers/listing.js");
const { storage } = require("../cloudConfig.js");

const upload = multer({ storage });

const validateListing = (req, res, next) => {
    const payload = req.body.listing || req.body;
    const { error } = listingSchema.validate(payload);
    if (error) {
        const message = error.details.map((el) => el.message).join(", ");
        return next(new ExpressError(400, message));
    }
    next();
};

router
    .route("/")
    .get(wrapAsync(listingController.index))
    .post(
        isLoggedIn,
        upload.single("image"),
        validateListing,
        wrapAsync(listingController.createListing)
    );

router.get("/:id/insights", wrapAsync(listingController.getInsights));

router
    .route("/:id")
    .get(wrapAsync(listingController.show))
    .put(
        isLoggedIn,
        upload.single("image"),
        wrapAsync(listingController.updateListing)
    )
    .delete(isLoggedIn, wrapAsync(listingController.deleteListing));

module.exports = router;
