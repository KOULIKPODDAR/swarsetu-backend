const User    = require('../models/User');
const Contact = require('../models/Contact');
const logger  = require('../config/logger');

// Tracks online users: userId -> Set of their WebSocket connections
// (a user might have the app open on 2 devices)
const onlineUsers = new Map();

class PresenceManager {
  // Call when a user's socket connects
  async userConnected(ws) {
    const userId = ws.userId;
    if (!userId) return;

    // Track the socket
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(ws);

    // Mark online in DB (only on first connection)
    if (onlineUsers.get(userId).size === 1) {
      try {
        await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });
      } catch (err) {
        logger.warn(`Presence update failed: ${err.message}`);
      }
      // Tell this user's contacts that they're online
      this.notifyContacts(userId, true);
    }

    logger.info(`Presence: ${ws.userName} online (${onlineUsers.get(userId).size} devices)`);
  }

  // Call when a user's socket disconnects
  async userDisconnected(ws) {
    const userId = ws.userId;
    if (!userId || !onlineUsers.has(userId)) return;

    const sockets = onlineUsers.get(userId);
    sockets.delete(ws);

    // If no more sockets, user is fully offline
    if (sockets.size === 0) {
      onlineUsers.delete(userId);
      const lastSeen = new Date();
      try {
        await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen });
      } catch (err) {
        logger.warn(`Presence update failed: ${err.message}`);
      }
      this.notifyContacts(userId, false, lastSeen);
      logger.info(`Presence: ${ws.userName} offline`);
    }
  }

  // Send a presence update to all of this user's contacts who are online
  async notifyContacts(userId, isOnline, lastSeen = new Date()) {
    try {
      // Find everyone who has THIS user in their contacts
      const contactEntries = await Contact.find({ contactUser: userId });

      for (const entry of contactEntries) {
        const ownerId = entry.owner.toString();
        this.sendToUser(ownerId, {
          type: 'contact_presence',
          payload: { userId, isOnline, lastSeen }
        });
      }
    } catch (err) {
      logger.warn(`notifyContacts failed: ${err.message}`);
    }
  }

  // Send a message to all sockets of a specific user. Returns true if delivered.
  sendToUser(userId, messageObj) {
    const sockets = onlineUsers.get(userId);
    if (!sockets || sockets.size === 0) return false;

    const data = JSON.stringify(messageObj);
    let delivered = false;
    for (const ws of sockets) {
      if (ws.readyState === 1) { // OPEN
        ws.send(data);
        delivered = true;
      }
    }
    return delivered;
  }

  // Is a user currently online?
  isOnline(userId) {
    return onlineUsers.has(userId);
  }
}

// Single shared instance
module.exports = new PresenceManager();