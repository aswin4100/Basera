const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const app = express();
const engine = require('ejs-mate');
app.engine('ejs', engine);
const Listing = require("./models/listing");
app.use(express.urlencoded({extended :true}));
app.use(methodOverride("_method"));
app.set("view engine","ejs");
app.set("views",path.join(__dirname,"/views"));
app.use(express.static(path.join(__dirname,"public")));
main().catch(err => console.log(err));
async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/wanderlust');
}
let port = 8080;
app.get("/",(req,res)=>{
    res.send("I think finally we are winning");
})
app.get("/listings",async (req,res)=>{
    let listings = await Listing.find({});
    // console.log(data);
    res.render("home.ejs",{listings});
})
app.get("/listings/:id",async (req,res)=>{
    let {id} = req.params;
    let listing = await Listing.findById(id);
    res.render("index.ejs", { listing });
})
app.put("/listings/:id",async(req,res)=>{
    let { id } = req.params;
    await Listing.findByIdAndUpdate(id,{...req.body.listing});
    res.redirect("/listings");
})
app.get("/listing/:id/edit",async(req,res)=>{
    let {id} = req.params;
    let listing = await Listing.findById(id);
    res.render("edit.ejs", { listing });
})
app.get("/listing/:id/delete",async(req,res)=>{
    let {id} = req.params;
    await Listing.findByIdAndDelete(id);
    res.redirect("/listings");
})

app.get("/listing/new",(req,res)=>{
    res.render("new.ejs");
})
app.post("/listing",async(req,res)=>{
    const newListing = new Listing(req.body.listing);
    await newListing.save();
    res.redirect("/listings");
})
app.listen(port,()=>{
console.log(`app is listening on port ${port}`);
})