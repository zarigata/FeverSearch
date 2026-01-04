const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const searchRoomSchema = new mongoose.Schema({
  roomId: {
    type: String,
    default: () => nanoid(10),
    unique: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    maxlength: 500
  },
  creator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  members: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    role: {
      type: String,
      enum: ['owner', 'moderator', 'member'],
      default: 'member'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  }],

  // Search history in this room
  searchHistory: [{
    query: String,
    searchedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    results: Number,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],

  // Shared results and annotations
  sharedResults: [{
    url: String,
    title: String,
    sharedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    annotation: String,
    tags: [String],
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],

  // Canvas/board for visual research
  canvas: {
    nodes: [{
      id: String,
      type: String, // 'search-result', 'note', 'image', 'link'
      position: {
        x: Number,
        y: Number
      },
      data: mongoose.Schema.Types.Mixed,
      connections: [String] // IDs of connected nodes
    }]
  },

  settings: {
    isPublic: {
      type: Boolean,
      default: false
    },
    allowMemberInvites: {
      type: Boolean,
      default: true
    },
    requireApproval: {
      type: Boolean,
      default: false
    }
  },

  // Active users in room
  activeUsers: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    cursor: {
      x: Number,
      y: Number
    },
    lastActive: Date
  }],

  isActive: {
    type: Boolean,
    default: true
  },
  isDeleted: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes
searchRoomSchema.index({ creator: 1 });
searchRoomSchema.index({ 'members.user': 1 });
searchRoomSchema.index({ roomId: 1 });

// Methods
searchRoomSchema.methods.addMember = async function(userId, role = 'member') {
  if (!this.members.some(m => m.user.toString() === userId.toString())) {
    this.members.push({ user: userId, role });
    await this.save();
  }
};

searchRoomSchema.methods.removeMember = async function(userId) {
  this.members = this.members.filter(m => m.user.toString() !== userId.toString());
  await this.save();
};

searchRoomSchema.methods.addSearch = async function(query, userId, resultCount) {
  this.searchHistory.push({
    query,
    searchedBy: userId,
    results: resultCount,
    timestamp: new Date()
  });

  // Keep only last 100 searches
  if (this.searchHistory.length > 100) {
    this.searchHistory = this.searchHistory.slice(-100);
  }

  await this.save();
};

searchRoomSchema.methods.shareResult = async function(resultData, userId, annotation = '') {
  this.sharedResults.push({
    url: resultData.url,
    title: resultData.title,
    sharedBy: userId,
    annotation,
    timestamp: new Date()
  });
  await this.save();
};

module.exports = mongoose.model('SearchRoom', searchRoomSchema);
