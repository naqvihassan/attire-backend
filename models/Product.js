const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  originalPrice: { type: Number },
  discountPercentage: { type: Number },
  imageSrc: { type: String, required: true },
  images: [{ type: String }],
  category: { type: String, required: true },
  subcategory: { type: String },
  tags: [{ type: String }],
  rating: { type: Number, default: 0 },
  reviewCount: { type: Number, default: 0 },
  inStock: { type: Boolean, default: true },
  sizes: [{ type: String }],
  colors: [
    {
      name: { type: String, required: true },
      hex: { type: String, required: true },
    },
  ],
  sku: { type: String, required: true },
  material: { type: String },
  trending: { type: Boolean, default: false },
  bestRated: { type: Boolean, default: false },
  mostPopular: { type: Boolean, default: false },
  featured: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  reviews: [
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      userName: { type: String, required: true },
      rating: { type: Number, required: true, min: 1, max: 5 },
      text: { type: String, required: true },
      date: { type: Date, default: Date.now },
      verified: { type: Boolean, default: false },
    },
  ],
});

productSchema.methods.calculateAverageRating = function () {
  if (this.reviews.length === 0) return 0;
  const totalRating = this.reviews.reduce((sum, review) => sum + review.rating, 0);
  return parseFloat((totalRating / this.reviews.length).toFixed(1));
};

productSchema.pre("save", function (next) {
  if (this.reviews && this.reviews.length > 0) {
    this.rating = this.calculateAverageRating();
    this.reviewCount = this.reviews.length;
  }
  next();
});

module.exports = mongoose.model("Product", productSchema);
