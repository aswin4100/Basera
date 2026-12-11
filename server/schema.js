const Joi = require("joi");

const LISTING_CATEGORIES = [
    "Trending",
    "Rooms",
    "Iconic Cities",
    "Mountains",
    "Castles",
    "Pools",
    "Camping",
    "Farms",
    "Arctic",
    "Beach",
];

module.exports.listingSchema = Joi.object({
    title: Joi.string().required(),
    description: Joi.string().required(),
    location: Joi.string().required(),
    price: Joi.number().required().min(0),
    country: Joi.string().required(),
    category: Joi.string()
        .valid(...LISTING_CATEGORIES)
        .optional(),
    maxGuests: Joi.number().integer().min(1).optional(),
    image: Joi.object({
        url: Joi.string().allow("", null),
        filename: Joi.string().allow("", null),
    }).optional(),
});

module.exports.reviewSchema = Joi.object({
    rating: Joi.number().required().min(1).max(5),
    comment: Joi.string().required(),
});
