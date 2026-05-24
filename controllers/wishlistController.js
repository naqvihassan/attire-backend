const Wishlist = require("../models/Wishlist");
const Product = require("../models/Product");

const POPULATE_OPTIONS = {
  path: "products",
  select: "name imageSrc price originalPrice discountPercentage rating reviewCount inStock category",
};

const formatWishlistItems = (wishlist) =>
  wishlist.products.map((product) => ({
    id: product._id,
    name: product.name,
    imageSrc: product.imageSrc,
    price: product.price,
    originalPrice: product.originalPrice,
    discountPercentage: product.discountPercentage,
    rating: product.rating,
    reviewCount: product.reviewCount,
    inStock: product.inStock,
    category: product.category,
    dateAdded: wishlist.dateAdded,
  }));

const getWishlist = async (req, res) => {
  try {
    let wishlist = await Wishlist.findOne({ user: req.user.id }).populate(POPULATE_OPTIONS);

    if (!wishlist) {
      wishlist = new Wishlist({ user: req.user.id, products: [] });
      await wishlist.save();
      return res.json({ items: [], count: 0 });
    }

    const items = formatWishlistItems(wishlist);
    res.json({ items, count: items.length });
  } catch (error) {
    console.error("Wishlist fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const addToWishlist = async (req, res) => {
  try {
    const { productId } = req.body;

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    let wishlist = await Wishlist.findOne({ user: req.user.id });
    if (!wishlist) wishlist = new Wishlist({ user: req.user.id, products: [] });

    if (wishlist.products.includes(productId)) {
      return res.status(400).json({ message: "Product already in wishlist" });
    }

    wishlist.products.push(productId);
    wishlist.dateAdded = Date.now();
    await wishlist.save();

    wishlist = await Wishlist.findById(wishlist._id).populate(POPULATE_OPTIONS);
    const items = formatWishlistItems(wishlist);
    res.json({ items, count: items.length });
  } catch (error) {
    console.error("Add to wishlist error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const removeFromWishlist = async (req, res) => {
  try {
    const { productId } = req.params;

    const wishlist = await Wishlist.findOne({ user: req.user.id });
    if (!wishlist) return res.status(404).json({ message: "Wishlist not found" });

    if (!wishlist.products.includes(productId)) {
      return res.status(404).json({ message: "Product not found in wishlist" });
    }

    wishlist.products = wishlist.products.filter((id) => id.toString() !== productId);
    await wishlist.save();

    const updatedWishlist = await Wishlist.findById(wishlist._id).populate(POPULATE_OPTIONS);
    const items = formatWishlistItems(updatedWishlist);
    res.json({ items, count: items.length });
  } catch (error) {
    console.error("Remove from wishlist error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
