const mongoose = require("mongoose");
const Order = require("../models/Order");
const Cart = require("../models/Cart");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

const getUserOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const query = { user: req.user.id };
    if (status && status !== "all") query.status = status;

    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const [orders, totalOrders] = await Promise.all([
      Order.find(query).sort({ date: -1 }).skip(skip).limit(limitNumber),
      Order.countDocuments(query),
    ]);

    const totalPages = Math.ceil(totalOrders / limitNumber);

    res.json({
      orders,
      pagination: {
        totalOrders,
        totalPages,
        currentPage: pageNumber,
        hasNextPage: pageNumber < totalPages,
        hasPrevPage: pageNumber > 1,
        limit: limitNumber,
      },
    });
  } catch (error) {
    console.error("Orders fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const getOrderById = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.orderId,
      user: req.user.id,
    });
    if (!order) return res.status(404).json({ message: "Order not found" });
    res.json(order);
  } catch (error) {
    console.error("Order fetch error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const createOrder = async (req, res) => {
  try {
    const {
      items,
      shippingAddress,
      billingAddress,
      paymentMethod,
      subtotal,
      shippingCost,
      discount,
      tax,
      total,
    } = req.body;

    if (!items || !shippingAddress || !billingAddress || !paymentMethod) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const newOrder = new Order({
      user: req.user.id,
      items,
      shippingAddress,
      billingAddress,
      paymentMethod,
      subtotal,
      shippingCost,
      discount,
      tax,
      total,
      status: "processing",
      paymentStatus: "paid",
      date: Date.now(),
      estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    });

    await newOrder.save();
    await Cart.findOneAndUpdate(
      { user: req.user.id },
      { items: [], updatedAt: Date.now() },
    );

    res.status(201).json(newOrder);
  } catch (error) {
    console.error("Order creation error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const createCheckoutSession = async (req, res) => {
  try {
    const { cartItems, successUrl, cancelUrl } = req.body;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: cartItems.map((item) => ({
        price_data: {
          currency: "usd",
          product_data: { name: item.name },
          unit_amount: item.price * 100,
        },
        quantity: item.quantity,
      })),
      mode: "payment",
      success_url:
        successUrl ||
        `${process.env.CLIENT_URL}/order-confirmation/stripe-success`,
      cancel_url: cancelUrl || `${process.env.CLIENT_URL}/checkout`,
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error("Checkout session error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const adminGetAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user", "name")
      .populate("items.product", "name price");

    const ordersWithUserName = orders.map((order) => ({
      ...order.toObject(),
      userName: order.user ? order.user.name : "Unknown User",
    }));

    res.json(ordersWithUserName);
  } catch (err) {
    console.error("Fetch orders error:", err);
    res.status(500).json({ message: err.message || "Failed to fetch orders" });
  }
};

const adminGetOrderById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await Order.findById(req.params.orderId)
      .populate("user", "name")
      .populate("items.product", "name price");

    if (!order) return res.status(404).json({ message: "Order not found" });

    res.json({
      ...order.toObject(),
      userName: order.user ? order.user.name : "Unknown User",
    });
  } catch (err) {
    console.error("Fetch order error:", err);
    res.status(500).json({ message: err.message || "Failed to fetch order" });
  }
};

const adminUpdateOrder = async (req, res) => {
  try {
    const { status } = req.body;

    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    if (
      !status ||
      !["processing", "shipped", "cancelled", "delivered"].includes(status)
    ) {
      return res.status(400).json({
        message:
          "Invalid status. Must be one of: processing, shipped, cancelled, delivered",
      });
    }

    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: "Order not found" });

    order.status = status;
    await order.save();

    const populatedOrder = await Order.findById(order._id)
      .populate("user", "name")
      .populate("items.product", "name price");

    res.json({
      ...populatedOrder.toObject(),
      userName: populatedOrder.user ? populatedOrder.user.name : "Unknown User",
    });
  } catch (err) {
    console.error("Update order error:", err);
    res.status(400).json({ message: err.message || "Failed to update order" });
  }
};

const adminGetDashboard = async (req, res) => {
  try {
    const { period } = req.query;

    if (!["30days", "6months", "1year"].includes(period)) {
      return res.status(400).json({
        message: "Invalid period. Must be one of: 30days, 6months, 1year",
      });
    }

    const startDate = new Date();
    if (period === "30days") startDate.setDate(startDate.getDate() - 30);
    else if (period === "6months") startDate.setMonth(startDate.getMonth() - 6);
    else startDate.setFullYear(startDate.getFullYear() - 1);

    const matchStage = { date: { $gte: startDate } };

    const [
      ordersPlaced,
      ordersDelivered,
      ordersProcessing,
      ordersShipped,
      ordersCancelled,
      itemsSoldResult,
      revenueData,
    ] = await Promise.all([
      Order.countDocuments(matchStage),
      Order.countDocuments({ ...matchStage, status: "delivered" }),
      Order.countDocuments({ ...matchStage, status: "processing" }),
      Order.countDocuments({ ...matchStage, status: "shipped" }),
      Order.countDocuments({ ...matchStage, status: "cancelled" }),
      Order.aggregate([
        { $match: matchStage },
        { $unwind: "$items" },
        { $group: { _id: null, totalItems: { $sum: "$items.quantity" } } },
      ]),
      Order.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: {
              $dateToString: {
                format: period === "30days" ? "%Y-%m-%d" : "%Y-%m",
                date: "$date",
              },
            },
            totalRevenue: { $sum: "$total" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const itemsSold =
      itemsSoldResult.length > 0 ? itemsSoldResult[0].totalItems : 0;
    const labels = [];
    const data = [];
    let totalRevenue = 0;

    if (period === "30days") {
      for (let i = 29; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split("T")[0];
        labels.push(dateStr);
        const entry = revenueData.find((e) => e._id === dateStr);
        const revenue = entry ? entry.totalRevenue : 0;
        data.push(revenue);
        totalRevenue += revenue;
      }
    } else {
      const months = period === "6months" ? 6 : 12;
      for (let i = months - 1; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthStr = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, "0")}`;
        labels.push(monthStr);
        const entry = revenueData.find((e) => e._id === monthStr);
        const revenue = entry ? entry.totalRevenue : 0;
        data.push(revenue);
        totalRevenue += revenue;
      }
    }

    res.json({
      ordersPlaced,
      ordersDelivered,
      ordersProcessing,
      ordersShipped,
      ordersCancelled,
      itemsSold,
      totalRevenue,
      graphData: { labels, data },
    });
  } catch (err) {
    console.error("Fetch dashboard stats error:", err);
    res
      .status(500)
      .json({ message: err.message || "Failed to fetch dashboard stats" });
  }
};

module.exports = {
  getUserOrders,
  getOrderById,
  createOrder,
  createCheckoutSession,
  adminGetAllOrders,
  adminGetOrderById,
  adminUpdateOrder,
  adminGetDashboard,
};
