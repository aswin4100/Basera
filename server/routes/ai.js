const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const aiController = require("../controllers/ai.js");

router.post("/semantic-search", wrapAsync(aiController.semanticSearch));
router.post("/concierge", wrapAsync(aiController.concierge));

module.exports = router;
