const express = require("express");
const router = express.Router();
const { isLoggedIn } = require("../middleware.js");
const wrapAsync = require("../utils/wrapAsync.js");
const bookingsController = require("../controllers/bookings.js");

router.post("/", isLoggedIn, wrapAsync(bookingsController.createBooking));
router.get("/my", isLoggedIn, wrapAsync(bookingsController.getMyBookings));
router.get("/host", isLoggedIn, wrapAsync(bookingsController.getHostBookings));
router.patch(
    "/:id/cancel",
    isLoggedIn,
    wrapAsync(bookingsController.cancelBooking)
);

module.exports = router;
