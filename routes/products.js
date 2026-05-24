const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/auth");
const {
  getNewArrivals, getTopSelling, getAllProducts, getProductById,
  searchProducts, getProductReviews, addProductReview, deleteProductReview,
  getAllReviews,
} = require("../controllers/productController");

// NOTE: specific routes must come before /:productId to avoid conflicts
router.get("/new-arrivals", getNewArrivals);
router.get("/top-selling", getTopSelling);
router.get("/search", searchProducts);
router.get("/", getAllProducts);
router.get("/:productId", getProductById);
router.get("/:productId/reviews", getProductReviews);
router.post("/:productId/reviews", authMiddleware, addProductReview);
router.delete("/:productId/reviews/:reviewId", authMiddleware, deleteProductReview);

module.exports = router;
