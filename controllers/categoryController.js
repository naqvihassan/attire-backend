const Category = require("../models/Category");
const Product = require("../models/Product");

const getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 });

    const categoriesWithProductCount = await Promise.all(
      categories.map(async (category) => {
        const productCount = await Product.countDocuments({ category: category.name });
        return { ...category._doc, productCount };
      })
    );

    res.json(categoriesWithProductCount);
  } catch (error) {
    console.error("Categories fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const getCategoryProducts = async (req, res) => {
  try {
    const { categoryName, subcategoryName } = req.params;
    const { minPrice, maxPrice, sizes, colors, sort, page = 1, limit = 10 } = req.query;

    const query = { category: categoryName };
    if (subcategoryName) query.subcategory = subcategoryName;

    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    if (sizes) query.sizes = { $in: sizes.split(",") };
    if (colors) query["colors.name"] = { $in: colors.split(",") };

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
    console.error("Category products fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { getAllCategories, getCategoryProducts };
