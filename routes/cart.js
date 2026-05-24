const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/auth");
const { getCart, addToCart, updateCartItem, removeFromCart, clearCart } = require("../controllers/cartController");

router.get("/", authMiddleware, getCart);
router.post("/", authMiddleware, addToCart);
router.delete("/", authMiddleware, clearCart);
router.put("/:itemId", authMiddleware, updateCartItem);
router.delete("/:itemId", authMiddleware, removeFromCart);

module.exports = router;
