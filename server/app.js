const dns = require("dns");
const path = require("path");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config({ path: path.join(__dirname, ".env") });

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const ExpressError = require("./utils/ExpressError");
const listingsRouter = require("./routes/listing.js");
const reviewsRouter = require("./routes/reviews.js");
const userRouter = require("./routes/user.js");
const bookingsRouter = require("./routes/bookings.js");
const aiRouter = require("./routes/ai.js");

const app = express();
app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(
    cors({
        origin:
            allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
        credentials: true,
    })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api/auth", userRouter);
app.use("/api/listings", listingsRouter);
app.use("/api/listings/:id/reviews", reviewsRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/ai", aiRouter);

app.use((req, res, next) => {
    next(new ExpressError(404, "Route not found"));
});

app.use((err, req, res, next) => {
    const status = err.status || 500;
    const message = err.message || "Internal server error";
    res.status(status).json({ error: message });
});

const port = process.env.PORT || 8080;
const mongoUrl = process.env.db_conn || "mongodb://127.0.0.1:27017/basera";

async function main() {
    try {
        console.log("Connecting to MongoDB...");
        await mongoose.connect(mongoUrl);
        console.log("MongoDB connected successfully");

        app.listen(port, () => {
            console.log(`Basera API server listening on port ${port}`);
        });
    } catch (err) {
        console.error("MongoDB connection failed:", err.message);
        process.exit(1);
    }
}

if (require.main === module) {
    main();
}

module.exports = app;
