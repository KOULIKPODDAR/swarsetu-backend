const logger = require('../config/logger');

class RoomManager {
  constructor() {
    // Store all active call rooms
    // Format: roomId → Map of userId → participant data
    this.rooms = new Map();
  }

  // Add a user to a call room
  joinRoom(callId, { userId, userName, ws, language }) {
    // Create room if it doesn't exist
    if (!this.rooms.has(callId)) {
      this.rooms.set(callId, new Map());
      // Track call metadata for saving to history later
      if (!this.roomMeta) this.roomMeta = new Map();
      this.roomMeta.set(callId, { startTime: Date.now(), firstJoiner: userId });
      logger.info(`Room created: ${callId}`);
    }

    const room = this.rooms.get(callId);

    // Max 2 people per call
    if (room.size >= 2 && !room.has(userId)) {
      logger.warn(`Room ${callId} is full`);
      return null;
    }

    // Add participant
    room.set(userId, {
      userId,
      userName,
      ws,
      language,
      joinedAt: Date.now()
    });

    logger.info(`${userName} joined room ${callId}`);

    return {
      participants: Array.from(room.values())
    };
  }

  // Remove a user from a call room
  leaveRoom(callId, userId) {
    const room = this.rooms.get(callId);
    if (!room) return;

    room.delete(userId);
    logger.info(`User ${userId} left room ${callId}`);

    // Delete empty room
    if (room.size === 0) {
      this.rooms.delete(callId);
      logger.info(`Room ${callId} deleted — empty`);
    }
  }

  // Get everyone in a room except one user
  getOtherParticipants(callId, excludeUserId) {
    const room = this.rooms.get(callId);
    if (!room) return [];

    return Array.from(room.values())
      .filter(p => p.userId !== excludeUserId);
  }
  // Add a line to the room's shared transcript
  addTranscriptLine(callId, line) {
    if (!this.roomMeta) this.roomMeta = new Map();
    const meta = this.roomMeta.get(callId);
    if (meta) {
      if (!meta.transcript) meta.transcript = [];
      meta.transcript.push(line);
    }
  }

  // Get the room's metadata (transcript, start time, etc.)
  getRoomMeta(callId) {
    if (!this.roomMeta) return null;
    return this.roomMeta.get(callId) || null;
  }

  // Clear room metadata after saving
  clearRoomMeta(callId) {
    if (this.roomMeta) this.roomMeta.delete(callId);
  }

  // Get all participants in a room
  getParticipants(callId) {
    const room = this.rooms.get(callId);
    if (!room) return [];
    return Array.from(room.values());
  }

  // Check if room exists
  roomExists(callId) {
    return this.rooms.has(callId) && 
           this.rooms.get(callId).size > 0;
  }

  // Get stats
  getStats() {
    return {
      activeRooms:       this.rooms.size,
      totalParticipants: Array.from(this.rooms.values())
                           .reduce((sum, r) => sum + r.size, 0)
    };
  }
}

module.exports = RoomManager;