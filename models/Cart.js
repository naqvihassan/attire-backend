const mongoose = require("mongoose");

const cartSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  items: [
    {
      product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true,
      },
      quantity: { type: Number, required: true, default: 1 },
      size: { type: String, required: true },
      color: { type: String, required: true },
      price: { type: Number, required: true },
    },
  ],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

cartSchema.methods.calculateTotals = function () {
  let subtotal = 0;
  this.items.forEach((item) => {
    subtotal += item.price * item.quantity;
  });
  return { subtotal, itemCount: this.items.length };
};

module.exports = mongoose.model("Cart", cartSchema);
