const mongoose = require('mongoose');

// One line of the conversation transcript
const transcriptLineSchema = new mongoose.Schema({
  speakerId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  speakerName: String,
  original:    String,   // what they said
  translated:  String,   // what the other person heard
  fromLang:    String,
  toLang:      String,
  at:          { type: Date, default: Date.now }
}, { _id: false });

const callSchema = new mongoose.Schema({
  callId: { type: String, index: true },

  // The two participants
  caller:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  callerName:   String,
  receiverName: String,
  callerLang:   String,
  receiverLang: String,

  // Call outcome
  status: {
    type: String,
    enum: ['completed', 'missed', 'declined', 'cancelled'],
    default: 'completed'
  },

  startedAt: { type: Date, default: Date.now },
  endedAt:   Date,
  duration:  { type: Number, default: 0 }, // seconds

  // Full conversation
  transcript: [transcriptLineSchema],

  createdAt: { type: Date, default: Date.now }
});

// Index for fast history lookups
callSchema.index({ caller: 1, createdAt: -1 });
callSchema.index({ receiver: 1, createdAt: -1 });

module.exports = mongoose.model('Call', callSchema);