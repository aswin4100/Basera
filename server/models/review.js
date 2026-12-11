const mongoose = require("mongoose");
const User = require("./user");
const reviewSchema = mongoose.Schema({
    Name : String,
    rating : {
        type : Number,
        min : 1,
        max : 5
    },
    comment : String,
    createdAt : {
        type : Date,
        default : Date.now
    },
    author: {
        type : mongoose.Schema.Types.ObjectId,
        ref : "User"
    }
})
module.exports = mongoose.model("Review",reviewSchema);