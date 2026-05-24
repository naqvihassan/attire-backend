const Cart = require("../models/Cart");
const Product = require("../models/Product");

const POPULATE_OPTIONS = {
  path: "items.product",
  select: "name imageSrc price originalPrice discountPercentage inStock",
};

const getCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user.id }).populate(POPULATE_OPTIONS);

    if (!cart) {
      cart = new Cart({ user: req.user.id, items: [] });
      await cart.save();
    }

    const totals = cart.calculateTotals();
    res.json({ items: cart.items, ...totals });
  } catch (error) {
    console.error("Cart fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const addToCart = async (req, res) => {
  try {
    const { productId, quantity, size, color } = req.body;

    if (quantity <= 0) {
      return res.status(400).json({ message: "Quantity must be greater than 0" });
    }

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: "Product not found" });
    if (!product.inStock) return res.status(400).json({ message: "Product is out of stock" });

    let cart = await Cart.findOne({ user: req.user.id });
    if (!cart) cart = new Cart({ user: req.user.id, items: [] });

    const existingItemIndex = cart.items.findIndex(
      (item) =>
        item.product.toString() === productId &&
        item.size === size &&
        item.color === color
    );

    if (existingItemIndex !== -1) {
      cart.items[existingItemIndex].quantity += quantity;
    } else {
      cart.items.push({ product: productId, quantity, size, color, price: product.price });
    }

    cart.updatedAt = Date.now();
    await cart.save();

    cart = await Cart.findById(cart._id).populate(POPULATE_OPTIONS);
    const totals = cart.calculateTotals();
    res.json({ items: cart.items, ...totals });
  } catch (error) {
    console.error("Add to cart error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const updateCartItem = async (req, res) => {
  try {
    const { quantity } = req.body;
    const { itemId } = req.params;

    if (quantity <= 0) {
      return res.status(400).json({ message: "Quantity must be greater than 0" });
    }

    const cart = await Cart.findOne({ user: req.user.id });
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    const item = cart.items.id(itemId);
    if (!item) return res.status(404).json({ message: "Item not found in cart" });

    item.quantity = quantity;
    cart.updatedAt = Date.now();
    await cart.save();

    const updatedCart = await Cart.findById(cart._id).populate(POPULATE_OPTIONS);
    const totals = updatedCart.calculateTotals();
    res.json({ items: updatedCart.items, ...totals });
  } catch (error) {
    console.error("Update cart item error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const removeFromCart = async (req, res) => {
  try {
    const { itemId } = req.params;

    const cart = await Cart.findOne({ user: req.user.id });
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    const item = cart.items.id(itemId);
    if (!item) return res.status(404).json({ message: "Item not found in cart" });

    cart.items.pull(itemId);
    cart.updatedAt = Date.now();
    await cart.save();

    const updatedCart = await Cart.findById(cart._id).populate(POPULATE_OPTIONS);
    const totals = updatedCart.calculateTotals();
    res.json({ items: updatedCart.items, ...totals });
  } catch (error) {
    console.error("Remove from cart error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const clearCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user.id });
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    cart.items = [];
    cart.updatedAt = Date.now();
    await cart.save();

    const totals = cart.calculateTotals();
    res.json({ items: [], ...totals });
  } catch (error) {
    console.error("Clear cart error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { getCart, addToCart, updateCartItem, removeFromCart, clearCart };
