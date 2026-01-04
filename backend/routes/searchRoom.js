const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const SearchRoom = require('../models/SearchRoom');
const { getIO } = require('../services/socket');

// @route   POST /api/rooms
// @desc    Create a new search room
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { name, description, isPublic } = req.body;

    const room = await SearchRoom.create({
      name,
      description,
      creator: req.user._id,
      members: [{
        user: req.user._id,
        role: 'owner'
      }],
      settings: {
        isPublic: isPublic || false
      }
    });

    await room.populate('creator', 'username displayName avatar');

    res.status(201).json({
      success: true,
      data: { room }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/rooms
// @desc    Get user's search rooms
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const rooms = await SearchRoom.find({
      $or: [
        { creator: req.user._id },
        { 'members.user': req.user._id }
      ],
      isDeleted: false
    })
      .populate('creator', 'username displayName avatar')
      .populate('members.user', 'username displayName avatar')
      .sort({ updatedAt: -1 });

    res.json({
      success: true,
      data: { rooms }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/rooms/:roomId
// @desc    Get room details
// @access  Private
router.get('/:roomId', protect, async (req, res) => {
  try {
    const room = await SearchRoom.findOne({ roomId: req.params.roomId })
      .populate('creator', 'username displayName avatar')
      .populate('members.user', 'username displayName avatar')
      .populate('searchHistory.searchedBy', 'username displayName')
      .populate('sharedResults.sharedBy', 'username displayName');

    if (!room) {
      return res.status(404).json({ success: false, error: 'Room not found' });
    }

    // Check if user is a member
    const isMember = room.members.some(m => m.user._id.toString() === req.user._id.toString());

    if (!isMember && !room.settings.isPublic) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    res.json({
      success: true,
      data: { room }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST /api/rooms/:roomId/join
// @desc    Join a search room
// @access  Private
router.post('/:roomId/join', protect, async (req, res) => {
  try {
    const room = await SearchRoom.findOne({ roomId: req.params.roomId });

    if (!room) {
      return res.status(404).json({ success: false, error: 'Room not found' });
    }

    if (!room.settings.isPublic && room.settings.requireApproval) {
      return res.status(403).json({ success: false, error: 'This room requires approval to join' });
    }

    await room.addMember(req.user._id);

    // Notify room members via Socket.IO
    const io = getIO();
    if (io) {
      io.to(`room:${room.roomId}`).emit('member:joined', {
        user: {
          id: req.user._id,
          username: req.user.username,
          displayName: req.user.displayName,
          avatar: req.user.avatar
        },
        timestamp: new Date()
      });
    }

    res.json({
      success: true,
      message: 'Joined room successfully',
      data: { room }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST /api/rooms/:roomId/search
// @desc    Perform search in room
// @access  Private
router.post('/:roomId/search', protect, async (req, res) => {
  try {
    const { query } = req.body;
    const room = await SearchRoom.findOne({ roomId: req.params.roomId });

    if (!room) {
      return res.status(404).json({ success: false, error: 'Room not found' });
    }

    // Perform search (reuse search logic)
    const SearchIndex = require('../models/SearchIndex');

    const results = await SearchIndex.find(
      { $text: { $search: query }, indexed: true },
      { score: { $meta: 'textScore' } }
    )
      .sort({ score: { $meta: 'textScore' } })
      .limit(20);

    // Add to room history
    await room.addSearch(query, req.user._id, results.length);

    // Broadcast to room members
    const io = getIO();
    if (io) {
      io.to(`room:${room.roomId}`).emit('room:search', {
        user: {
          username: req.user.username,
          displayName: req.user.displayName
        },
        query,
        resultCount: results.length,
        timestamp: new Date()
      });
    }

    res.json({
      success: true,
      data: {
        query,
        results,
        total: results.length
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST /api/rooms/:roomId/share
// @desc    Share a result in room
// @access  Private
router.post('/:roomId/share', protect, async (req, res) => {
  try {
    const { url, title, annotation, tags } = req.body;
    const room = await SearchRoom.findOne({ roomId: req.params.roomId });

    if (!room) {
      return res.status(404).json({ success: false, error: 'Room not found' });
    }

    await room.shareResult({ url, title }, req.user._id, annotation);

    // Broadcast to room
    const io = getIO();
    if (io) {
      io.to(`room:${room.roomId}`).emit('result:shared', {
        user: {
          username: req.user.username,
          displayName: req.user.displayName
        },
        url,
        title,
        annotation,
        timestamp: new Date()
      });
    }

    res.json({
      success: true,
      message: 'Result shared successfully'
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   DELETE /api/rooms/:roomId
// @desc    Delete search room
// @access  Private
router.delete('/:roomId', protect, async (req, res) => {
  try {
    const room = await SearchRoom.findOne({ roomId: req.params.roomId });

    if (!room) {
      return res.status(404).json({ success: false, error: 'Room not found' });
    }

    // Only creator can delete
    if (room.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, error: 'Only room creator can delete the room' });
    }

    room.isDeleted = true;
    await room.save();

    res.json({
      success: true,
      message: 'Room deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
