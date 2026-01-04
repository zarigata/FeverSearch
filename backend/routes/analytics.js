const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');

// @route   GET /api/analytics/dashboard
// @desc    Get analytics dashboard
// @access  Private (Admin only)
router.get('/dashboard', protect, authorize('admin'), async (req, res) => {
  try {
    const Analytics = require('../models/Analytics');
    const User = require('../models/User');
    const Video = require('../models/Video');
    const File = require('../models/File');

    const totalUsers = await User.countDocuments();
    const totalVideos = await Video.countDocuments({ isDeleted: false });
    const totalFiles = await File.countDocuments({ isDeleted: false });

    const recentSearches = await Analytics.find({ eventType: 'search' })
      .sort({ createdAt: -1 })
      .limit(10);

    const topSearches = await Analytics.aggregate([
      { $match: { eventType: 'search' } },
      { $group: { _id: '$searchQuery', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalVideos,
          totalFiles
        },
        recentSearches,
        topSearches
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/analytics/usage
// @desc    Get user usage statistics
// @access  Private
router.get('/usage', protect, async (req, res) => {
  try {
    const Analytics = require('../models/Analytics');
    const { startDate, endDate } = req.query;

    const query = { user: req.user._id };

    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const usage = await Analytics.aggregate([
      { $match: query },
      { $group: { _id: '$eventType', count: { $sum: 1 } } }
    ]);

    res.json({
      success: true,
      data: { usage }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
