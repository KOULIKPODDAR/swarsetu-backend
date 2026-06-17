const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type:      String,
    required:  true,
    trim:      true,
    maxlength: 50
  },

  // ── Identity ──────────────────────────────────────────
  email: {
    type:      String,
    required:  true,
    unique:    true,
    lowercase: true,
    trim:      true
  },
  phoneNumber: {
    type:     String,
    unique:   true,
    sparse:   true,    // allows null while we migrate old users
    trim:     true
  },
  password: {
    type:      String,
    required:  true,
    minlength: 8,
    select:    false
  },
  preferredLanguage: {
    type:    String,
    default: 'en'
  },

  // ── Profile ───────────────────────────────────────────
  avatarColor: {
    type:    String,
    default: '#1a237e'
  },
  about: {
    type:    String,
    default: 'Available on SwarSetu',
    maxlength: 140
  },

  // ── Verification status ───────────────────────────────
  isPhoneVerified: { type: Boolean, default: false },
  isEmailVerified: { type: Boolean, default: false },

  // ── Presence (online/offline) ─────────────────────────
  isOnline: { type: Boolean, default: false },
  lastSeen: { type: Date,    default: Date.now },

  // ── Push notifications (Firebase) ─────────────────────
  pushToken: { type: String, default: null },

  createdAt: {
    type:    Date,
    default: Date.now
  }
});

// Index for fast lookups by phone or email
userSchema.index({ phoneNumber: 1 });
userSchema.index({ email: 1 });

// Hash password before saving
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

// Check password
userSchema.methods.isPasswordCorrect = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Return a safe public version (no password) for sending to other users
userSchema.methods.toPublicJSON = function() {
  return {
    id:                this._id,
    name:              this.name,
    email:             this.email,
    phoneNumber:       this.phoneNumber,
    preferredLanguage: this.preferredLanguage,
    avatarColor:       this.avatarColor,
    about:             this.about,
    isOnline:          this.isOnline,
    lastSeen:          this.lastSeen
  };
};

module.exports = mongoose.model('User', userSchema);