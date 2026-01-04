const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');

// @route   GET /api/user/profile
// @desc    Get user profile
// @access  Private
router.get('/profile', protect, async (req, res) => {
  try {
    res.json({
      success: true,
      data: { user: req.user }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   PUT /api/user/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', protect, async (req, res) => {
  try {
    const { displayName, bio, avatar } = req.body;

    if (displayName) req.user.displayName = displayName;
    if (bio !== undefined) req.user.bio = bio;
    if (avatar) req.user.avatar = avatar;

    await req.user.save();

    const Analytics = require('../models/Analytics');
    await Analytics.create({
      user: req.user._id,
      eventType: 'profile_update'
    });

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: { user: req.user }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/user/storage
// @desc    Get storage usage
// @access  Private
router.get('/storage', protect, async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        used: req.user.storageUsed,
        quota: req.user.storageQuota,
        percentage: req.user.storagePercentage,
        available: req.user.storageQuota - req.user.storageUsed
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/user/activity
// @desc    Get user activity
// @access  Private
router.get('/activity', protect, async (req, res) => {
  try {
    const Analytics = require('../models/Analytics');
    const { limit = 50, page = 1 } = req.query;

    const activities = await Analytics.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Analytics.countDocuments({ user: req.user._id });

    res.json({
      success: true,
      data: {
        activities,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
