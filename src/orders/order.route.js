const express = require('express');
const mongoose = require('mongoose');
const Order = require('./order.model');
const router = express.Router();

router.post('/create-order', async (req, res) => {
  try {
    const { userId, items, totalPrice, tax, grandTotal } = req.body;

    if (!userId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Missing order data' });
    }

    const normalizedItems = items.map((item, index) => ({
      ...item,
      productId: item.productId != null ? String(item.productId) : undefined,
    }));

    const invalidItem = normalizedItems.find((item) => !item.productId || item.quantity == null || item.price == null);
    if (invalidItem) {
      console.error('Invalid order item:', invalidItem);
      return res.status(400).json({ message: 'Invalid order items. productId, quantity, and price are required.' });
    }

    const createdOrder = new Order({ userId, items: normalizedItems, totalPrice, tax, grandTotal });
    const savedOrder = await createdOrder.save();

    res.status(201).json(savedOrder);
  } catch (err) {
    console.error('Error creating order:', err.message);
    res.status(500).json({ message: 'Failed to create order' });
  }
});

router.get('/user/:userId', async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  try {
    const orders = await Order.find({ userId }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Error fetching user orders:', err.message);
    res.status(500).json({ message: 'Failed to fetch user orders' });
  }
});

router.get('/all', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Error fetching orders:', err.message);
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
});

module.exports = router;
