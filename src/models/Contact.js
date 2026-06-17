const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema({
  // The user who owns this contact entry
  owner: {
    type:     mongoose.Schema.Types.ObjectId,
    ref:      'User',
    required: true
  },

  // The user who was added as a contact
  contactUser: {
    type:     mongoose.Schema.Types.ObjectId,
    ref:      'User',
    required: true
  },

  // Optional nickname the owner gives this contact
  nickname: {
    type:    String,
    trim:    true,
    default: ''
  },

  // Whether this contact is a favourite
  isFavourite: {
    type:    Boolean,
    default: false
  },

  // Whether this contact is blocked
  isBlocked: {
    type:    Boolean,
    default: false
  },

  createdAt: {
    type:    Date,
    default: Date.now
  }
});

// A user can only add the same contact once
contactSchema.index({ owner: 1, contactUser: 1 }, { unique: true });

module.exports = mongoose.model('Contact', contactSchema);