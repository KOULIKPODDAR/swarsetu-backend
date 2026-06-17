const jwt    = require('jsonwebtoken');
const User   = require('../models/User');
const logger = require('../config/logger');

// ── protect: REST route guard ───────────────────────────
// Checks the Authorization header for a valid JWT,
// then attaches the user to req.user
async function protect(req, res, next) {
  try {
    let token;

    // Token comes as "Authorization: Bearer <token>"
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ error: 'Not logged in. Please sign in.' });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Find the user
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'User no longer exists' });
    }

    // Attach user to request
    req.user = user;
    next();

  } catch (err) {
    logger.warn(`Auth failed: ${err.message}`);
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

// ── authenticateWS: WebSocket guard ─────────────────────
// Verifies the token passed as ?token= in the WS URL.
// Returns the user object, or null if invalid.
async function authenticateWS(token) {
  try {
    if (!token) return null;
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    return user || null;
  } catch (err) {
    logger.warn(`WS auth failed: ${err.message}`);
    return null;
  }
}

module.exports = { protect, authenticateWS };