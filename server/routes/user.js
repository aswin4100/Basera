const express = require("express");
const router = express.Router();
const userController = require("../controllers/users.js");
const { isLoggedIn } = require("../middleware.js");
const wrapAsync = require("../utils/wrapAsync.js");

router.post("/signup", wrapAsync(userController.signup));
router.post("/login", wrapAsync(userController.login));
router.post("/logout", userController.logout);
router.get("/me", isLoggedIn, userController.me);

module.exports = router;
