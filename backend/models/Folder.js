const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const folderSchema = new mongoose.Schema({
  folderId: {
    type: String,
    default: () => nanoid(12),
    unique: true,
    index: true
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: [true, 'Folder name is required'],
    trim: true,
    maxlength: [100, 'Folder name cannot exceed 100 characters']
  },
  description: {
    type: String,
    maxlength: 500
  },
  parent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Folder',
    default: null
  },
  path: {
    type: String,
    default: '/'
  },
  color: {
    type: String,
    default: '#4285F4'
  },
  icon: {
    type: String,
    default: 'folder'
  },
  isShared: {
    type: Boolean,
    default: false
  },
  sharedWith: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    permission: {
      type: String,
      enum: ['view', 'edit', 'admin'],
      default: 'view'
    }
  }],
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: Date
}, {
  timestamps: true
});

// Indexes
folderSchema.index({ owner: 1, parent: 1 });
folderSchema.index({ owner: 1, isDeleted: 1 });

module.exports = mongoose.model('Folder', folderSchema);
