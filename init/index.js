const mongoose = require("mongoose");
const Listing = require("../models/listing");
const initData = require("./data");
console.log(initData);
main()
.then(()=>{
    console.log("connection sucessfull...");
})
.catch(err => console.log(err));
async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/wanderlust');
  console.log("connection sucessful");
  await Listing.deleteMany({});
  console.log(initData);
console.log(Listing);
  await Listing.insertMany(initData.data);
}
