const express = require("express");
const router = express.Router();
const User = require("../models/user.js");
const passport = require("passport");
const userController = require("../controllers/users.js");
const { saveRedirectUrl } = require("../middleware.js");
router.route("/signUp")
.get(userController.signup)
.post(userController.login);
router.route("/login")
.get(saveRedirectUrl,userController.finLogin)
.post(passport.authenticate("local",{ failureRedirect: '/login',failureFlash : true}),userController.logout);
router.get("/logout",userController.logout);
module.exports = router;