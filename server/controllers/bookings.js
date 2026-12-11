const mongoose = require("mongoose");
const Booking = require("../models/booking");
const Listing = require("../models/listing");

const MS_PER_DAY = 1000 * 60 * 60 * 24;

module.exports.createBooking = async (req, res) => {
    const { listing: listingParam, listingId, checkIn, checkOut, guests } = req.body;
    const targetListingId = listingId || listingParam;

    if (!targetListingId || !checkIn || !checkOut || guests === undefined) {
        return res.status(400).json({
            error: "listingId, checkIn, checkOut, and guests are required",
        });
    }

    if (!mongoose.Types.ObjectId.isValid(targetListingId)) {
        return res.status(404).json({ error: "Listing not found" });
    }

    const newCheckIn = new Date(checkIn);
    const newCheckOut = new Date(checkOut);

    if (Number.isNaN(newCheckIn.getTime()) || Number.isNaN(newCheckOut.getTime())) {
        return res.status(400).json({ error: "Invalid checkIn or checkOut date" });
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (newCheckIn < today) {
        return res.status(400).json({ error: "Check-in date cannot be in the past" });
    }

    if (newCheckIn >= newCheckOut) {
        return res
            .status(400)
            .json({ error: "Check-out date must be after check-in date" });
    }

    const guestCount = Number(guests);
    if (!Number.isInteger(guestCount) || guestCount < 1) {
        return res
            .status(400)
            .json({ error: "Guests must be a positive integer" });
    }

    const listing = await Listing.findById(targetListingId);
    if (!listing) {
        return res.status(404).json({ error: "Listing not found" });
    }

    if (listing.owner && listing.owner.equals(req.user._id)) {
        return res
            .status(403)
            .json({ error: "Hosts cannot book their own listing" });
    }

    const maxAllowedGuests = listing.maxGuests || 2;
    if (guestCount > maxAllowedGuests) {
        return res.status(400).json({
            error: `Maximum ${maxAllowedGuests} guests allowed for this listing`,
        });
    }

    const overlappingBooking = await Booking.findOne({
        listing: listing._id,
        status: "confirmed",
        checkIn: { $lt: newCheckOut },
        checkOut: { $gt: newCheckIn },
    });

    if (overlappingBooking) {
        return res.status(409).json({
            error: "This listing is already booked for the selected dates",
        });
    }

    const nights = Math.ceil((newCheckOut - newCheckIn) / MS_PER_DAY);
    const totalPrice = nights * listing.price;

    const booking = new Booking({
        listing: listing._id,
        user: req.user._id,
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        guests: guestCount,
        totalPrice,
        status: "confirmed",
    });

    await booking.save();
    await booking.populate("listing");

    return res.status(201).json({ booking });
};

module.exports.getMyBookings = async (req, res) => {
    const bookings = await Booking.find({ user: req.user._id })
        .populate("listing")
        .sort({ createdAt: -1 });

    return res.status(200).json({ bookings });
};

module.exports.getHostBookings = async (req, res) => {
    const ownedListings = await Listing.find({ owner: req.user._id }).select(
        "_id"
    );
    const listingIds = ownedListings.map((listing) => listing._id);

    const bookings = await Booking.find({ listing: { $in: listingIds } })
        .populate("listing")
        .populate("user", "username email")
        .sort({ createdAt: -1 });

    return res.status(200).json({ bookings });
};

module.exports.cancelBooking = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: "Booking not found" });
    }

    const booking = await Booking.findById(id).populate("listing");
    if (!booking) {
        return res.status(404).json({ error: "Booking not found" });
    }

    const isGuest = booking.user && booking.user.equals(req.user._id);
    const isOwner =
        booking.listing &&
        booking.listing.owner &&
        booking.listing.owner.equals(req.user._id);

    if (!isGuest && !isOwner) {
        return res
            .status(403)
            .json({ error: "You don't have permission to cancel this booking" });
    }

    booking.status = "cancelled";
    await booking.save();

    return res.status(200).json({ booking });
};
