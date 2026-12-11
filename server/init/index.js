const dns = require("dns");
const path = require("path");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const Listing = require("../models/listing");
const initData = require("./data");

const mongoUrl =
    process.env.ATLASDB_URL ||
    process.env.db_conn ||
    "mongodb://127.0.0.1:27017/basera";

const DEFAULT_OWNER_ID = "6abf6c3e6cd2b5bb7f06e41c";

function inferCategory(listing) {
    const text = `${listing.title || ""} ${listing.description || ""}`.toLowerCase();
    if (text.includes("beach") || text.includes("ocean") || text.includes("coastal")) {
        return "Beach";
    }
    if (text.includes("mountain") || text.includes("ski") || text.includes("chalet") || text.includes("highlands")) {
        return "Mountains";
    }
    if (text.includes("castle")) {
        return "Castles";
    }
    if (text.includes("pool") || text.includes("infinity")) {
        return "Pools";
    }
    if (text.includes("camp") || text.includes("treehouse") || text.includes("safari")) {
        return "Camping";
    }
    if (text.includes("farm") || text.includes("cottage") || text.includes("eco")) {
        return "Farms";
    }
    if (text.includes("arctic") || text.includes("snow")) {
        return "Arctic";
    }
    if (text.includes("city") || text.includes("downtown") || text.includes("penthouse") || text.includes("tokyo") || text.includes("brownstone") || text.includes("canal")) {
        return "Iconic Cities";
    }
    if (text.includes("loft") || text.includes("room") || text.includes("apartment")) {
        return "Rooms";
    }
    return "Trending";
}

function mapSeedListings(listings) {
    return listings.map((obj) => ({
        ...obj,
        owner: obj.owner || DEFAULT_OWNER_ID,
        geometry: obj.geometry || {
            type: "Point",
            coordinates: [0, 0],
        },
        category: obj.category || inferCategory(obj),
        maxGuests: obj.maxGuests || 4,
    }));
}

async function main() {
    try {
        console.log("Connecting to MongoDB...");
        await mongoose.connect(mongoUrl);
        console.log("MongoDB connected successfully");

        const seededListings = mapSeedListings(initData.data);
        await Listing.deleteMany({});
        const inserted = await Listing.insertMany(seededListings);
        console.log(`Seeded ${inserted.length} listings successfully.`);
    } catch (err) {
        console.error("Failed to seed database:", err.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

if (require.main === module) {
    main();
}

module.exports = { mapSeedListings };
