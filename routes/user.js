const express = require("express");
const router = express.Router();
const { authMiddleware } = require("../middleware/auth");
const {
  getProfile, updateProfile, updateEmail, updatePassword, deleteAccount,
  getAddresses, addAddress, updateAddress, deleteAddress, setDefaultAddress,
  getPaymentMethods, addPaymentMethod, deletePaymentMethod, setDefaultPaymentMethod,
} = require("../controllers/userController");

router.get("/profile", authMiddleware, getProfile);
router.put("/profile", authMiddleware, updateProfile);
router.put("/email", authMiddleware, updateEmail);
router.put("/password", authMiddleware, updatePassword);
router.delete("/", authMiddleware, deleteAccount);

router.get("/addresses", authMiddleware, getAddresses);
router.post("/addresses", authMiddleware, addAddress);
router.put("/addresses/:addressId", authMiddleware, updateAddress);
router.delete("/addresses/:addressId", authMiddleware, deleteAddress);
router.put("/addresses/:addressId/default", authMiddleware, setDefaultAddress);

router.get("/payment-methods", authMiddleware, getPaymentMethods);
router.post("/payment-methods", authMiddleware, addPaymentMethod);
router.delete("/payment-methods/:paymentId", authMiddleware, deletePaymentMethod);
router.put("/payment-methods/:paymentId/default", authMiddleware, setDefaultPaymentMethod);

module.exports = router;
