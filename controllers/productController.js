const xss = require("xss");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");
const User = require("../models/User");

const getNewArrivals = async (req, res) => {
  try {
    const { limit = 4, filter, featured = true } = req.query;
    const query = { featured: featured === "true" };
    if (filter) query.gender = filter;

    const products = await Product.find(query).sort({ createdAt: -1 }).limit(Number(limit));
    res.json(products);
  } catch (error) {
    console.error("New arrivals fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const getTopSelling = async (req, res) => {
  try {
    const { limit = 4, filter, trending = true } = req.query;
    const query = { trending: trending === "true" };

    if (filter === "trending") query.trending = true;
    else if (filter === "best-rated") query.bestRated = true;
    else if (filter === "most-popular") query.mostPopular = true;

    const products = await Product.find(query).sort({ rating: -1 }).limit(Number(limit));
    res.json(products);
  } catch (error) {
    console.error("Top selling products fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const getAllProducts = async (req, res) => {
  try {
    const { category, minPrice, maxPrice, sizes, colors, sort, page = 1, limit = 10, search } = req.query;
    const query = {};

    if (category) query.category = category;

    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    if (sizes) query.sizes = { $in: sizes.split(",") };
    if (colors) query["colors.name"] = { $in: colors.split(",") };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { tags: { $regex: search, $options: "i" } },
      ];
    }

    const sortMap = {
      "price-asc": { price: 1 },
      "price-desc": { price: -1 },
      newest: { createdAt: -1 },
      rating: { rating: -1 },
    };
    const sortOption = sortMap[sort] || { createdAt: -1 };

    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const [products, totalProducts] = await Promise.all([
      Product.find(query).sort(sortOption).skip(skip).limit(limitNumber),
      Product.countDocuments(query),
    ]);

    const totalPages = Math.ceil(totalProducts / limitNumber);

    res.json({
      products,
      pagination: {
        totalProducts,
        totalPages,
        currentPage: pageNumber,
        hasNextPage: pageNumber < totalPages,
        hasPrevPage: pageNumber > 1,
        limit: limitNumber,
      },
    });
  } catch (error) {
    console.error("Products fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (error) {
    console.error("Product fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const searchProducts = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.status(400).json({ message: "Search query is required" });

    const products = await Product.find({
      $or: [
        { name: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { tags: { $regex: q, $options: "i" } },
      ],
    }).limit(20);

    res.json(products);
  } catch (error) {
    console.error("Product search error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const getProductReviews = async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product.reviews);
  } catch (error) {
    console.error("Error fetching product reviews:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const addProductReview = async (req, res) => {
  try {
    const rawRating = req.body.rating;
    const rawText = req.body.text;

    if (!rawRating || !rawText) {
      return res.status(400).json({ message: "Rating and review text are required" });
    }

    const rating = Number(rawRating);
    const text = xss(rawText.trim());

    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    const existingReviewIndex = product.reviews.findIndex(
      (review) => review.user && review.user.toString() === req.user.id
    );

    const user = await User.findById(req.user.id);
    const userName = xss(user.name?.trim());

    if (existingReviewIndex >= 0) {
      product.reviews[existingReviewIndex].rating = rating;
      product.reviews[existingReviewIndex].text = text;
      product.reviews[existingReviewIndex].date = Date.now();
      product.reviews[existingReviewIndex].userName = userName;
    } else {
      product.reviews.push({
        user: req.user.id,
        userName,
        rating,
        text,
        date: Date.now(),
        verified: await Order.exists({
          user: req.user.id,
          "items.product": req.params.productId,
          status: "delivered",
        }),
      });
    }

    product.rating = product.calculateAverageRating();
    product.reviewCount = product.reviews.length;
    await product.save();

    res.json(product.reviews);
  } catch (error) {
    console.error("Error adding product review:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const deleteProductReview = async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    const reviewIndex = product.reviews.findIndex(
      (review) => review._id.toString() === req.params.reviewId
    );

    if (reviewIndex === -1) return res.status(404).json({ message: "Review not found" });

    if (product.reviews[reviewIndex].user.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to delete this review" });
    }

    product.reviews.splice(reviewIndex, 1);
    product.rating = product.calculateAverageRating();
    product.reviewCount = product.reviews.length;
    await product.save();

    res.json({ message: "Review deleted successfully" });
  } catch (error) {
    console.error("Error deleting product review:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const getAllReviews = async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    const products = await Product.find({ "reviews.0": { $exists: true } }).lean();

    let allReviews = [];
    products.forEach((product) => {
      if (product.reviews?.length > 0) {
        allReviews.push(
          ...product.reviews.map((review) => ({
            id: new mongoose.Types.ObjectId(),
            user: review.user,
            name: review.userName,
            verified: true,
            rating: review.rating,
            text: review.text,
          }))
        );
      }
    });

    const shuffled = allReviews.sort(() => Math.random() - 0.5).slice(0, Number(limit));
    res.json({ reviews: shuffled, totalReviews: allReviews.length });
  } catch (error) {
    console.error("Reviews fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getNewArrivals, getTopSelling, getAllProducts, getProductById,
  searchProducts, getProductReviews, addProductReview, deleteProductReview,
  getAllReviews,
};
