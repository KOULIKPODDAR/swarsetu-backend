const express = require('express');
const jwt     = require('jsonwebtoken');
const User    = require('../models/User');
const router  = express.Router();

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// Random avatar colour for new users
const AVATAR_COLORS = ['#1a237e', '#00838f', '#6a1b9a', '#c62828', '#2e7d32', '#e65100', '#283593'];
function randomColor() {
  return AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
}

// ── POST /api/auth/register ───────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, preferredLanguage, phoneNumber, isPhoneVerified } = req.body;

    // Phone number is now required
    if (!phoneNumber?.trim()) {
      return res.status(400).json({ error: 'Phone number is required' });
    }

    // Phone already exists?
    const existingPhone = await User.findOne({ phoneNumber: phoneNumber.trim() });
    if (existingPhone) {
      return res.status(400).json({ error: 'Phone number already registered' });
    }

    // Email already exists? (only check if email was provided)
    if (email?.trim()) {
      const existingEmail = await User.findOne({ email: email.toLowerCase().trim() });
      if (existingEmail) {
        return res.status(400).json({ error: 'Email already registered' });
      }
    }

    const user = await User.create({
      name,
      email:           email?.trim() || undefined,
      password,
      preferredLanguage,
      phoneNumber:     phoneNumber.trim(),
      isPhoneVerified: isPhoneVerified === true,
      avatarColor:     randomColor()
    });

    const token = signToken(user._id);

    res.status(201).json({
      token,
      user: user.toPublicJSON()
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/auth/login ──────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email?.toLowerCase().trim() })
                           .select('+password');

    if (!user || !(await user.isPasswordCorrect(password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user._id);

    res.json({
      token,
      user: user.toPublicJSON()
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;