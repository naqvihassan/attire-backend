const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/auth");
const { getUserOrders, getOrderById, createOrder, createCheckoutSession } = require("../controllers/orderController");

router.get("/", authMiddleware, getUserOrders);
router.get("/:orderId", authMiddleware, getOrderById);
router.post("/", authMiddleware, createOrder);
router.post("/checkout-session", createCheckoutSession);

module.exports = router;
