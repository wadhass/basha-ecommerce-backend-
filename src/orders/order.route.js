const express = require('express');
const mongoose = require('mongoose');
const Order = require('./order.model');
const Product = require('../products/products.model');
const verifyToken = require('../middleware/verifyToken');
const verifyAdmin = require('../middleware/verifyAdmin');
const router = express.Router();

router.post('/create-order', verifyToken, async (req, res) => {
  try {
    const { items, shippingAddress, paymentMethod } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty' });
    }

    if (!shippingAddress?.fullName || !shippingAddress?.phone ||
        !shippingAddress?.addressLine1 || !shippingAddress?.city ||
        !shippingAddress?.postalCode || !shippingAddress?.country) {
      return res.status(400).json({ message: 'A complete shipping address is required' });
    }

    const normalizedItems = [];
    for (const item of items) {
      if (!item.productId || !mongoose.Types.ObjectId.isValid(item.productId)) {
        return res.status(400).json({ message: 'Invalid product in cart' });
      }
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ message: 'Invalid item quantity' });
      }

      const product = await Product.findOne({
        _id: item.productId,
        isActive: { $ne: false },
      });
      if (!product) {
        return res.status(404).json({ message: 'A product in your cart is no longer available' });
      }
      const availableStock = Number.isInteger(product.stock) ? product.stock : 0;
      if (availableStock < quantity) {
        return res.status(409).json({
          message: `Only ${availableStock} unit(s) of ${product.name} are available`,
        });
      }

      normalizedItems.push({
        productId: String(product._id),
        name: product.name,
        price: product.price,
        quantity,
        image: product.image,
      });
    }

    const totalPrice = normalizedItems.reduce(
      (total, item) => total + item.price * item.quantity,
      0
    );
    const tax = Number((totalPrice * 0.05).toFixed(2));
    const grandTotal = Number((totalPrice + tax).toFixed(2));

    const reservedItems = [];
    try {
      for (const item of normalizedItems) {
        const reservation = await Product.updateOne(
          {
            _id: item.productId,
            isActive: { $ne: false },
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } }
        );
        if (reservation.modifiedCount !== 1) {
          const error = new Error(`Stock changed for ${item.name}. Please review your cart.`);
          error.statusCode = 409;
          throw error;
        }
        reservedItems.push(item);
      }

      const createdOrder = new Order({
        userId: req.userId,
        items: normalizedItems,
        totalPrice,
        tax,
        grandTotal,
        shippingAddress,
        paymentMethod: paymentMethod === 'Cash on Delivery' ? paymentMethod : 'Cash on Delivery',
      });
      const savedOrder = await createdOrder.save();
      return res.status(201).json(savedOrder);
    } catch (error) {
      for (const item of reservedItems) {
        try {
          await Product.updateOne(
            { _id: item.productId },
            { $inc: { stock: item.quantity } }
          );
        } catch (rollbackError) {
          console.error(`Failed to restore stock for ${item.productId}:`, rollbackError.message);
        }
      }
      throw error;
    }
  } catch (err) {
    console.error('Error creating order:', err.message);
    res.status(err.statusCode || 500).json({
      message: err.statusCode ? err.message : 'Failed to create order',
    });
  }
});

router.get('/user/:userId', verifyToken, async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }
  if (req.role !== 'admin' && req.userId !== userId) {
    return res.status(403).json({ message: 'You can only view your own orders' });
  }

  try {
    const orders = await Order.find({ userId }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Error fetching user orders:', err.message);
    res.status(500).json({ message: 'Failed to fetch user orders' });
  }
});

router.get('/all', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Error fetching orders:', err.message);
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
});

router.patch('/:orderId/status', verifyToken, verifyAdmin, async (req, res) => {
  const { orderId } = req.params;
  const { status, paymentStatus } = req.body;

  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    return res.status(400).json({ message: 'Invalid order ID' });
  }

  const updates = {};
  if (status) updates.status = status;
  if (paymentStatus) updates.paymentStatus = paymentStatus;
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: 'Status or payment status is required' });
  }

  try {
    const existingOrder = await Order.findById(orderId);
    if (!existingOrder) return res.status(404).json({ message: 'Order not found' });

    const order = await Order.findByIdAndUpdate(orderId, updates, {
      new: true,
      runValidators: true,
    });

    if (status === 'Cancelled' && existingOrder.status !== 'Cancelled') {
      for (const item of existingOrder.items) {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity } }
        );
      }
    }

    res.json(order);
  } catch (err) {
    console.error('Error updating order:', err.message);
    res.status(400).json({ message: 'Invalid order status' });
  }
});

module.exports = router;
