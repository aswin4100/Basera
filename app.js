const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config();
const { MongoStore }  = require('connect-mongo');
const express = require("express");
require("dotenv").config();
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const app = express();
const engine = require('ejs-mate');
const { listingSchema,reviewSchema  } = require("./schema.js");
const ExpressError = require("./utils/ExpressError");
app.engine('ejs', engine);
const mongo_url = process.env.db_conn;
const Listing = require("./models/listing");
const listings = require("./routes/listing.js");
const reviews = require("./routes/reviews.js");
const Review = require("./models/review.js");
const userRouter = require("./routes/user.js");
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({extended :true}));
const session = require("express-session");
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const User = require("./models/user.js");
const store = MongoStore.create({
    mongoUrl : mongo_url,
    crypto : {
        secret : process.env.secret
    },
    touchAfter: 24 * 3600,
});
store.on("error",()=>{
    console.log("ERROR IN MONGO SESSION STORE",err);
});
const sessionOptions = {
    store,
    secret : process.env.secret,
    resave : false,
    saveUninitialized : true,
    cookie : {
        expires : Date.now() + 7 * 24 * 60 * 60 * 1000,
        maxAge : 7 * 24 * 60 * 60 * 1000,
        httpOnly : true
    }
};
app.use(session(sessionOptions));
app.use(flash());
passport.use(new LocalStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());
app.use(passport.initialize());
app.use(passport.session());
app.use((req, res, next) => {
    console.log("CURRENT USER:", req.user);
    res.locals.success = req.flash("success");
    res.locals.error = req.flash("error");
    res.locals.currentUser = req.user;
    next();
});

const validateReview = (req,res,next) => {
    const { error } =  reviewSchema.validate(req.body);
    if(error){
        throw new ExpressError(400,error);
    }
    next();
};
app.use(methodOverride("_method"));
app.set("view engine","ejs");
app.set("views",path.join(__dirname,"/views"));


function wrapAsync(fun){
    return function(req,res,next){
        fun(req,res,next).catch((err)=>{
            next(err);
        })
    }
}

app.get("/demoUser",async (req,res)=>{
    const fakeUser = new User({
        email : "student@gmail.com",
        username : "aswinReddy"
    })
    let registeredUser = await User.register(fakeUser,"password");
    res.send(registeredUser);
})
app.use("/listings",listings);
app.use("/listings/:id/reviews",reviews);
app.use("/",userRouter);
app.use((req,res,next)=>{
    next(new ExpressError(500,"Page not found"));
})
app.use((err,req,res,next)=>{
    let {status = 400,message = "something here"} = err;
    res.render("error.ejs",{err});
})

const port = 8080;

async function main() {
    try {
        console.log("Connecting to MongoDB...");

        await mongoose.connect(mongo_url);

        console.log("MongoDB connected successfully");

        app.listen(port, () => {
            console.log(` App is listening on port ${port}`);
        });

    } catch (err) {
        console.log("MongoDB connection failed:");
        console.log(err.message);
    }
}

main();