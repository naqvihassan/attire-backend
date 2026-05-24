const express = require("express");
const router = express.Router();
const { getAllCategories, getCategoryProducts } = require("../controllers/categoryController");

router.get("/", getAllCategories);
router.get("/:categoryName/products", getCategoryProducts);
router.get("/:categoryName/:subcategoryName/products", getCategoryProducts);

module.exports = router;
