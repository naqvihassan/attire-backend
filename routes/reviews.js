const express = require("express");
const router = express.Router();
const { getAllReviews } = require("../controllers/productController");

router.get("/", getAllReviews);

module.exports = router;
