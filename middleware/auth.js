const jwt = require("jsonwebtoken");
const User = require("../models/User");

const generateToken = (user) => {
  return jwt.sign({ id: user._id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

const authMiddleware = (req, res, next) => {
  try {
    const token = req.header("x-auth-token");
    if (!token) {
      return res.status(401).json({ message: "No token, authorization denied" });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: "Token is not valid" });
  }
};

const isAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("userType");
    if (user && user.userType === "admin") {
      return next();
    }
    return res.status(403).json({ message: "Not authorized as admin" });
  } catch (error) {
    console.error("isAdmin error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { generateToken, authMiddleware, isAdmin };
