const express = require('express');
const jwt     = require('jsonwebtoken');
const User    = require('../models/User');
const router  = express.Router();

// ── Helper: create JWT token ──────────────────────────
function signToken(userId) {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

// ── POST /api/auth/register ───────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, preferredLanguage } = req.body;

    // Check if email already exists
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ 
        error: 'Email already registered' 
      });
    }

    // Create new user
    const user  = await User.create({ 
      name, 
      email, 
      password, 
      preferredLanguage 
    });
    
    const token = signToken(user._id);

    res.status(201).json({
      token,
      user: {
        id:                user._id,
        name:              user.name,
        email:             user.email,
        preferredLanguage: user.preferredLanguage
      }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/auth/login ──────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user and include password field
    const user = await User.findOne({ email }).select('+password');
    
    if (!user || !(await user.isPasswordCorrect(password))) {
      return res.status(401).json({ 
        error: 'Invalid email or password' 
      });
    }

    const token = signToken(user._id);

    res.json({
      token,
      user: {
        id:                user._id,
        name:              user.name,
        email:             user.email,
        preferredLanguage: user.preferredLanguage
      }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;