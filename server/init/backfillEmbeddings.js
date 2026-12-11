const dns = require("dns");
const path = require("path");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const Listing = require("../models/listing");
const {
    buildListingEmbeddingText,
    generateEmbedding,
} = require("../utils/aiHelpers");

const mongoUrl = process.env.db_conn || "mongodb://127.0.0.1:27017/basera";

async function backfillEmbeddings() {
    try {
        console.log("Connecting to MongoDB...");
        await mongoose.connect(mongoUrl);
        console.log("Connected to MongoDB");

        const listings = await Listing.find({
            $or: [
                { embedding: { $exists: false } },
                { embedding: null },
                { embedding: { $size: 0 } },
            ],
        }).select("+embedding");

        console.log(`Found ${listings.length} listing(s) missing embeddings.`);

        let updatedCount = 0;
        for (const listing of listings) {
            const text = buildListingEmbeddingText(listing);
            if (!text) {
                console.log(`Skipping listing ${listing._id}: no text content`);
                continue;
            }

            try {
                listing.embedding = await generateEmbedding(text);
                await listing.save();
                updatedCount += 1;
                console.log(
                    `[${updatedCount}/${listings.length}] Embedded "${listing.title}" (${listing._id})`
                );
            } catch (err) {
                console.error(
                    `Failed to embed listing ${listing._id}:`,
                    err.message
                );
            }
        }

        console.log(
            `Backfill complete. Updated ${updatedCount} of ${listings.length} listing(s).`
        );
    } catch (err) {
        console.error("Backfill error:", err.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

backfillEmbeddings();
