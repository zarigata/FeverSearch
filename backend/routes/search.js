const express = require('express');
const router = express.Router();
const { optionalAuth } = require('../middleware/auth');
const SmartAnswerEngine = require('../services/smartAnswer');

// Initialize Smart Answer Engine
const smartAnswer = new SmartAnswerEngine();

// @route   GET /api/search/query
// @desc    Search the web with smart answers
// @access  Public
router.get('/query', optionalAuth, async (req, res) => {
  try {
    const { q, page = 1, limit = 10 } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        error: 'Search query is required'
      });
    }

    const SearchIndex = require('../models/SearchIndex');
    const Analytics = require('../models/Analytics');

    // Try to generate smart answer (only for first page)
    let answer = null;
    if (parseInt(page) === 1) {
      answer = await smartAnswer.generateAnswer(q);
    }

    // Perform text search
    const results = await SearchIndex.find(
      { $text: { $search: q }, indexed: true, isSpam: false },
      { score: { $meta: 'textScore' } }
    )
      .sort({ score: { $meta: 'textScore' }, pageRank: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    // Get total count
    const total = await SearchIndex.countDocuments({
      $text: { $search: q },
      indexed: true,
      isSpam: false
    });

    // Log analytics if user is logged in
    if (req.user) {
      await Analytics.create({
        user: req.user._id,
        eventType: 'search',
        searchQuery: q,
        searchResults: total,
        metadata: {
          hasSmartAnswer: !!answer
        }
      });

      // Update user search count
      req.user.totalSearches += 1;
      await req.user.save();
    }

    res.json({
      success: true,
      data: {
        query: q,
        smartAnswer: answer,
        results,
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

// @route   GET /api/search/suggestions
// @desc    Get search suggestions
// @access  Public
router.get('/suggestions', async (req, res) => {
  try {
    const { q } = req.query;

    if (!q || q.length < 2) {
      return res.json({ success: true, data: { suggestions: [] } });
    }

    const SearchIndex = require('../models/SearchIndex');

    // Get suggestions based on popular searches
    const suggestions = await SearchIndex.find({
      $or: [
        { title: { $regex: q, $options: 'i' } },
        { keywords: { $in: [new RegExp(q, 'i')] } }
      ],
      indexed: true
    })
      .select('title url domain')
      .sort({ clickCount: -1, pageRank: -1 })
      .limit(10);

    res.json({
      success: true,
      data: {
        query: q,
        suggestions: suggestions.map(s => ({
          text: s.title,
          url: s.url,
          domain: s.domain
        }))
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/search/trends
// @desc    Get trending searches
// @access  Public
router.get('/trends', async (req, res) => {
  try {
    const Analytics = require('../models/Analytics');

    const trends = await Analytics.aggregate([
      { $match: { eventType: 'search', createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } },
      { $group: { _id: '$searchQuery', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      success: true,
      data: {
        trends: trends.map(t => ({ query: t._id, count: t.count }))
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
