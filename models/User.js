const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String },
  googleId: { type: String },
  profilePicture: { type: String },
  phone: { type: String },
  userType: {
    type: String,
    enum: ["user", "admin"],
    default: "user",
    required: true,
  },
  created: { type: Date, default: Date.now },
  addresses: [
    {
      name: { type: String, required: true },
      streetAddress: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postalCode: { type: String, required: true },
      country: { type: String, required: true },
      isDefault: { type: Boolean, default: false },
    },
  ],
  paymentMethods: [
    {
      type: { type: String, required: true },
      cardBrand: { type: String },
      lastFour: { type: String },
      expiryMonth: { type: Number },
      expiryYear: { type: Number },
      isDefault: { type: Boolean, default: false },
    },
  ],
});

module.exports = mongoose.model("User", userSchema);
