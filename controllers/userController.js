const bcrypt = require("bcryptjs");
const xss = require("xss");
const User = require("../models/User");
const Cart = require("../models/Cart");
const Wishlist = require("../models/Wishlist");
const { generateToken } = require("../middleware/auth");

const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (error) {
    console.error("Profile fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { name, phone, userType } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { name, phone, userType },
      { new: true }
    ).select("-password");
    res.json(user);
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const updateEmail = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const existingUser = await User.findOne({ email });
    if (existingUser && existingUser._id.toString() !== user._id.toString()) {
      return res.status(400).json({ message: "Email already in use" });
    }

    if (user.password) {
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) return res.status(400).json({ message: "Invalid password" });
    }

    user.email = email;
    await user.save();

    const token = generateToken(user);
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, profilePicture: user.profilePicture },
    });
  } catch (error) {
    console.error("Email update error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.password) {
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) return res.status(400).json({ message: "Invalid current password" });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    console.error("Password update error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const deleteAccount = async (req, res) => {
  try {
    await User.findByIdAndDelete(req.user.id);
    await Cart.findOneAndDelete({ user: req.user.id });
    await Wishlist.findOneAndDelete({ user: req.user.id });
    res.json({ message: "Account deleted successfully" });
  } catch (error) {
    console.error("Account deletion error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// === ADDRESSES ===

const getAddresses = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user.addresses);
  } catch (error) {
    console.error("Addresses fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const addAddress = async (req, res) => {
  try {
    const name = xss(req.body.name?.trim());
    const streetAddress = xss(req.body.streetAddress?.trim());
    const city = xss(req.body.city?.trim());
    const state = xss(req.body.state?.trim());
    const postalCode = xss(req.body.postalCode?.trim());
    const country = xss(req.body.country?.trim());
    const isDefault = req.body.isDefault;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (isDefault) {
      user.addresses.forEach((address) => { address.isDefault = false; });
    }

    user.addresses.push({ name, streetAddress, city, state, postalCode, country, isDefault });
    await user.save();

    res.json(user.addresses);
  } catch (error) {
    console.error("Address add error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const updateAddress = async (req, res) => {
  try {
    const { name, streetAddress, city, state, postalCode, country, isDefault } = req.body;
    const addressId = req.params.addressId;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const address = user.addresses.id(addressId);
    if (!address) return res.status(404).json({ message: "Address not found" });

    if (isDefault && !address.isDefault) {
      user.addresses.forEach((addr) => { addr.isDefault = false; });
    }

    Object.assign(address, { name, streetAddress, city, state, postalCode, country, isDefault });
    await user.save();

    res.json(user.addresses);
  } catch (error) {
    console.error("Address update error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const deleteAddress = async (req, res) => {
  try {
    const addressId = req.params.addressId;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const address = user.addresses.id(addressId);
    if (!address) return res.status(404).json({ message: "Address not found" });

    if (address.isDefault) {
      return res.status(400).json({ message: "Cannot delete default address" });
    }

    user.addresses.pull(addressId);
    await user.save();

    res.json(user.addresses);
  } catch (error) {
    console.error("Address delete error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const setDefaultAddress = async (req, res) => {
  try {
    const addressId = req.params.addressId;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const address = user.addresses.id(addressId);
    if (!address) return res.status(404).json({ message: "Address not found" });

    user.addresses.forEach((addr) => {
      addr.isDefault = addr._id.toString() === addressId;
    });

    await user.save();
    res.json(user.addresses);
  } catch (error) {
    console.error("Set default address error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// === PAYMENT METHODS ===

const getPaymentMethods = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user.paymentMethods);
  } catch (error) {
    console.error("Payment methods fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const addPaymentMethod = async (req, res) => {
  try {
    const type = xss(req.body.type?.trim());
    const cardBrand = xss(req.body.cardBrand?.trim());
    const lastFour = xss(req.body.lastFour?.trim());
    const expiryMonth = xss(req.body.expiryMonth?.toString().trim());
    const expiryYear = xss(req.body.expiryYear?.toString().trim());
    const isDefault = req.body.isDefault;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (isDefault) {
      user.paymentMethods.forEach((method) => { method.isDefault = false; });
    }

    user.paymentMethods.push({ type, cardBrand, lastFour, expiryMonth, expiryYear, isDefault });
    await user.save();

    res.json(user.paymentMethods);
  } catch (error) {
    console.error("Payment method add error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const deletePaymentMethod = async (req, res) => {
  try {
    const paymentId = req.params.paymentId;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const paymentMethod = user.paymentMethods.id(paymentId);
    if (!paymentMethod) return res.status(404).json({ message: "Payment method not found" });

    if (paymentMethod.isDefault) {
      return res.status(400).json({ message: "Cannot delete default payment method" });
    }

    user.paymentMethods.pull(paymentId);
    await user.save();

    res.json(user.paymentMethods);
  } catch (error) {
    console.error("Payment method delete error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const setDefaultPaymentMethod = async (req, res) => {
  try {
    const paymentId = req.params.paymentId;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const paymentMethod = user.paymentMethods.id(paymentId);
    if (!paymentMethod) return res.status(404).json({ message: "Payment method not found" });

    user.paymentMethods.forEach((method) => {
      method.isDefault = method._id.toString() === paymentId;
    });

    await user.save();
    res.json(user.paymentMethods);
  } catch (error) {
    console.error("Set default payment method error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getProfile, updateProfile, updateEmail, updatePassword, deleteAccount,
  getAddresses, addAddress, updateAddress, deleteAddress, setDefaultAddress,
  getPaymentMethods, addPaymentMethod, deletePaymentMethod, setDefaultPaymentMethod,
};
