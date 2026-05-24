const bcrypt = require("bcryptjs");
const xss = require("xss");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const User = require("../models/User");

// === PRODUCTS ===

const getAllProducts = async (req, res) => {
  try {
    const products = await Product.find().lean();
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const createProduct = async (req, res) => {
  try {
    const {
      name, description, price, originalPrice, discountPercentage,
      category, subcategory, sizes, colors, sku, imageSrc, imageAlt,
      trending, featured, bestRated, mostPopular, material, tags, inStock,
    } = req.body;

    if (!name) return res.status(400).json({ message: "Product name is required" });
    if (!description) return res.status(400).json({ message: "Description is required" });
    if (!price || price <= 0) return res.status(400).json({ message: "Valid price is required" });
    if (!category) return res.status(400).json({ message: "Category is required" });
    if (!imageSrc) return res.status(400).json({ message: "Image URL is required" });
    if (!sku) return res.status(400).json({ message: "SKU is required" });

    if (colors && !Array.isArray(colors)) {
      return res.status(400).json({ message: "Colors must be an array" });
    }
    if (sizes && !Array.isArray(sizes)) {
      return res.status(400).json({ message: "Sizes must be an array" });
    }
    if (tags && !Array.isArray(tags)) {
      return res.status(400).json({ message: "Tags must be an array" });
    }

    const sanitizedColors = (colors || []).map((color) => {
      if (!color.name || !color.hex) {
        throw new Error("Each color must have a name and hex code");
      }
      return { name: xss(color.name.trim()), hex: xss(color.hex.trim()) };
    });

    const sanitizedTags = (tags || []).map((tag) => xss(tag.trim()));

    if (originalPrice || discountPercentage) {
      if (!originalPrice || originalPrice <= 0) {
        return res.status(400).json({ message: "Original price is required when discount is specified" });
      }
      if (originalPrice <= price) {
        return res.status(400).json({ message: "Original price must be greater than price after discount" });
      }
      const effectiveDiscount = discountPercentage
        ? parseFloat(discountPercentage)
        : ((originalPrice - price) / originalPrice) * 100;
      if (effectiveDiscount < 0 || effectiveDiscount > 100) {
        return res.status(400).json({ message: "Discount must be 0–100%" });
      }
    }

    const product = new Product({
      name: xss(name.trim()),
      description: xss(description.trim()),
      price: parseFloat(price),
      originalPrice: originalPrice ? parseFloat(originalPrice) : undefined,
      discountPercentage: discountPercentage
        ? parseFloat(discountPercentage)
        : originalPrice
        ? ((originalPrice - price) / originalPrice) * 100
        : undefined,
      category: xss(category.trim()),
      subcategory: subcategory ? xss(subcategory.trim()) : undefined,
      sizes: sizes || [],
      colors: sanitizedColors,
      sku: xss(sku.trim()),
      imageSrc: xss(imageSrc.trim()),
      imageAlt: imageAlt ? xss(imageAlt.trim()) : undefined,
      trending: trending || false,
      featured: featured || false,
      bestRated: bestRated || false,
      mostPopular: mostPopular || false,
      material: material ? xss(material.trim()) : undefined,
      tags: sanitizedTags,
      inStock: inStock !== undefined ? inStock : true,
    });

    const newProduct = await product.save();
    res.status(201).json(newProduct);
  } catch (err) {
    console.error("Create product error:", err);
    res.status(400).json({ message: err.message || "Failed to create product" });
  }
};

const updateProduct = async (req, res) => {
  try {
    const {
      name, description, price, originalPrice, discountPercentage,
      category, subcategory, sizes, colors, sku, imageSrc, imageAlt,
      trending, featured, bestRated, mostPopular, material, tags, inStock,
    } = req.body;

    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    if (name !== undefined && !name) return res.status(400).json({ message: "Product name is required" });
    if (description !== undefined && !description) return res.status(400).json({ message: "Description is required" });
    if (price !== undefined && (!price || price <= 0)) return res.status(400).json({ message: "Valid price is required" });
    if (category !== undefined && !category) return res.status(400).json({ message: "Category is required" });
    if (imageSrc !== undefined && !imageSrc) return res.status(400).json({ message: "Image URL is required" });
    if (sku !== undefined && !sku) return res.status(400).json({ message: "SKU is required" });
    if (colors !== undefined && !Array.isArray(colors)) return res.status(400).json({ message: "Colors must be an array" });
    if (sizes !== undefined && !Array.isArray(sizes)) return res.status(400).json({ message: "Sizes must be an array" });
    if (tags !== undefined && !Array.isArray(tags)) return res.status(400).json({ message: "Tags must be an array" });

    if (colors) {
      for (const color of colors) {
        if (!color.name || !color.hex) {
          return res.status(400).json({ message: "Each color must have a name and hex code" });
        }
      }
    }

    if (originalPrice !== undefined || discountPercentage !== undefined) {
      const newPrice = price !== undefined ? parseFloat(price) : product.price;
      const newOriginalPrice = originalPrice !== undefined ? parseFloat(originalPrice) : product.originalPrice;
      if (!newOriginalPrice || newOriginalPrice <= 0) {
        return res.status(400).json({ message: "Original price is required when discount is specified" });
      }
      if (newOriginalPrice <= newPrice) {
        return res.status(400).json({ message: "Original price must be greater than price after discount" });
      }
      const effectiveDiscount =
        discountPercentage !== undefined
          ? parseFloat(discountPercentage)
          : ((newOriginalPrice - newPrice) / newOriginalPrice) * 100;
      if (effectiveDiscount < 0 || effectiveDiscount > 100) {
        return res.status(400).json({ message: "Discount percentage must be between 0 and 100" });
      }
      product.originalPrice = newOriginalPrice;
      product.discountPercentage = effectiveDiscount;
    }

    if (name !== undefined) product.name = name;
    if (description !== undefined) product.description = description;
    if (price !== undefined) product.price = parseFloat(price);
    if (category !== undefined) product.category = category;
    if (subcategory !== undefined) product.subcategory = subcategory;
    if (sizes !== undefined) product.sizes = sizes;
    if (colors !== undefined) product.colors = colors;
    if (sku !== undefined) product.sku = sku;
    if (imageSrc !== undefined) product.imageSrc = imageSrc;
    if (imageAlt !== undefined) product.imageAlt = imageAlt;
    if (trending !== undefined) product.trending = trending;
    if (featured !== undefined) product.featured = featured;
    if (bestRated !== undefined) product.bestRated = bestRated;
    if (mostPopular !== undefined) product.mostPopular = mostPopular;
    if (material !== undefined) product.material = material;
    if (tags !== undefined) product.tags = tags;
    if (inStock !== undefined) product.inStock = inStock;

    const updatedProduct = await product.save();
    res.json(updatedProduct);
  } catch (err) {
    console.error("Update product error:", err);
    res.status(400).json({ message: err.message || "Failed to update product" });
  }
};

const deleteProduct = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.productId)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }

    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    await product.deleteOne();
    res.json({ message: "Product deleted successfully" });
  } catch (err) {
    console.error("Delete product error:", err);
    res.status(500).json({ message: err.message || "Failed to delete product" });
  }
};

// === ACCOUNT ===

const updateAdminEmail = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) return res.status(401).json({ message: "Incorrect password" });

    const existingUser = await User.findOne({ email, _id: { $ne: user._id } });
    if (existingUser) return res.status(400).json({ message: "Email already in use" });

    user.email = email;
    await user.save();

    res.json({ message: "Email updated successfully" });
  } catch (err) {
    console.error("Update admin email error:", err);
    res.status(500).json({ message: err.message || "Failed to update email" });
  }
};

const updateAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current and new password are required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters long" });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isPasswordValid) return res.status(401).json({ message: "Incorrect current password" });

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: "Password updated successfully" });
  } catch (err) {
    console.error("Update admin password error:", err);
    res.status(500).json({ message: err.message || "Failed to update password" });
  }
};

module.exports = {
  getAllProducts, createProduct, updateProduct, deleteProduct,
  updateAdminEmail, updateAdminPassword,
};
