const mongoose = require("mongoose");
const Listing = require("../models/listing");
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");

const DEFAULT_IMAGE = {
    url: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=60",
    filename: "default-listing",
};

function getGeocodingClient() {
    const mapToken = process.env.MAP_TOKEN;
    if (!mapToken) {
        return null;
    }
    return mbxGeocoding({ accessToken: mapToken });
}

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports.index = async (req, res) => {
    const { search } = req.query;
    let filter = {};

    if (search && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), "i");
        filter = {
            $or: [{ title: regex }, { location: regex }, { country: regex }],
        };
    }

    const listings = await Listing.find(filter).populate(
        "owner",
        "username email"
    );
    return res.status(200).json({ listings });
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
        image,
        owner: req.user._id,
        geometry: {
            type: "Point",
            coordinates,
        },
    });

    await newListing.save();
    await newListing.populate("owner", "username email");

    return res.status(201).json({ listing: newListing });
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

    await listing.save();
    await listing.populate("owner", "username email");

    return res.status(200).json({ listing });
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
