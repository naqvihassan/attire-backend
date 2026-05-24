const express = require("express");
const router = express.Router();
const { authMiddleware, isAdmin } = require("../middleware/auth");
const {
  getAllProducts, createProduct, updateProduct, deleteProduct,
  updateAdminEmail, updateAdminPassword,
} = require("../controllers/adminController");
const {
  adminGetAllOrders, adminGetOrderById, adminUpdateOrder, adminGetDashboard,
} = require("../controllers/orderController");

// Products
router.get("/products", authMiddleware, isAdmin, getAllProducts);
router.post("/products", authMiddleware, isAdmin, createProduct);
router.put("/products/:productId", authMiddleware, isAdmin, updateProduct);
router.delete("/products/:productId", authMiddleware, isAdmin, deleteProduct);

// Orders
router.get("/orders", authMiddleware, isAdmin, adminGetAllOrders);
router.get("/orders/:orderId", authMiddleware, isAdmin, adminGetOrderById);
router.put("/orders/:orderId", authMiddleware, isAdmin, adminUpdateOrder);

// Dashboard
router.get("/dashboard", authMiddleware, isAdmin, adminGetDashboard);

// Account
router.put("/account/email", authMiddleware, isAdmin, updateAdminEmail);
router.put("/account/password", authMiddleware, isAdmin, updateAdminPassword);

module.exports = router;
