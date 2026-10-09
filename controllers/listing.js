const Listing = require("../models/listing");
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");
const mapToken = process.env.MAP_TOKEN;
const geocodingClient = mbxGeocoding({
    accessToken: mapToken
});
module.exports.index = async (req, res) => {
    const { search } = req.query;
    let listings;
    if (search) {
        listings = await Listing.find({
            $or: [
                { title: { $regex: search, $options: "i" } },
                { location: { $regex: search, $options: "i" } },
                { country: { $regex: search, $options: "i" } }
            ]
        }).populate("owner");
    } else {
        listings = await Listing.find({}).populate("owner");
    }
    res.render("home.ejs", { listings });
};

module.exports.newListing = (req, res) => {
    res.render("new.ejs");
};

module.exports.show = async (req, res) => {
    const { id } = req.params;

    const listing = await Listing
        .findById(id)
        .populate("reviews")
        .populate("owner");
        console.log(listing);
    res.render("index.ejs", { listing ,mapToken: process.env.MAP_TOKEN});
};

module.exports.updateListing = async (req, res) => {
    const { id } = req.params;
    let listing = await Listing.findById(id);
    if(!listing.owner.equals(res.locals.currUser._id)){
        req.flash("error","you don't have perrmission to edit");
        return res.redirect(`/listings/${id}`);
    }
   let response = await geocodingClient
    .forwardGeocode({
        query: req.body.listing.location,
        limit: 1
    })
    .send();

if (response.body.features.length === 0) {
    req.flash("error", "Location not found");
    return res.redirect(`/listings/${id}/edit`);
}

let coordinates = response.body.features[0].geometry.coordinates;

listing.set({
    ...req.body.listing,
    geometry: {
        type: "Point",
        coordinates: coordinates
    }
});

await listing.save();
    if(typeof req.file !== "undefined"){
    let url = req.file.path;
    let filename = req.file.filename;
    listing.image = { url, filename };
    await listing.save();
    }
   
    res.redirect("/listings");
};

module.exports.edit = async (req, res) => {
    const { id } = req.params;

    const listing = await Listing.findById(id);

    res.render("edit.ejs", { listing });
};

module.exports.deleteListing = async (req, res) => {
    const { id } = req.params;

    await Listing.findByIdAndDelete(id);

    res.redirect("/listings");
};

module.exports.showNewListing = async (req, res) => {

    let url = req.file.path;
    let filename = req.file.filename;

    const newListing = new Listing(req.body.listing);

    newListing.owner = req.user._id;
    newListing.image = { url, filename };

    let response = await geocodingClient
        .forwardGeocode({
            query: req.body.listing.location,
            limit: 1
        })
        .send();

    if (response.body.features.length === 0) {
        req.flash("error", "Location not found");
        return res.redirect("/listings/new");
    }

    const coordinates = response.body.features[0].geometry.coordinates;

    newListing.geometry = {
        type: "Point",
        coordinates: coordinates
    };

    await newListing.save();

    req.flash(
        "success",
        "New Listing has been successfully added"
    );

    res.redirect("/listings");
};