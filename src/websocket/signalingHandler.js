const presenceManager = require('./presenceManager');
const User            = require('../models/User');
const logger          = require('../config/logger');

// Tracks pending calls: callId -> { callerId, receiverId, callerName, callerLang }
const pendingCalls = new Map();

class SignalingHandler {
  constructor(ws) {
    this.ws = ws;
  }

  // Wire up the signaling message types onto this socket
  handle(type, payload) {
    switch (type) {
      case 'call_user':     return this.callUser(payload);
      case 'accept_call':   return this.acceptCall(payload);
      case 'decline_call':  return this.declineCall(payload);
      case 'cancel_call':   return this.cancelCall(payload);
      default: return false; // not a signaling message
    }
  }

  // Caller initiates a call to a contact
  async callUser({ receiverId, callId, callerLang }) {
    const callerId   = this.ws.userId;
    const callerName = this.ws.userName;

    if (!receiverId || !callId) return;

    // Is the receiver online?
    if (!presenceManager.isOnline(receiverId)) {
      this.ws.send(JSON.stringify({
        type: 'call_failed',
        payload: { reason: 'offline', message: 'User is offline' }
      }));
      return;
    }

    // Remember this pending call
    pendingCalls.set(callId, { callerId, receiverId, callerName, callerLang });

    // Get receiver's language for the caller's info
    let receiverName = 'User';
    try {
      const receiver = await User.findById(receiverId).select('name');
      if (receiver) receiverName = receiver.name;
    } catch {}

    // Ring the receiver
    const delivered = presenceManager.sendToUser(receiverId, {
      type: 'incoming_call',
      payload: { callId, callerId, callerName, callerLang }
    });

    if (delivered) {
      // Tell caller it's ringing
      this.ws.send(JSON.stringify({
        type: 'call_ringing',
        payload: { callId, receiverId, receiverName }
      }));
      logger.info(`Call: ${callerName} ringing ${receiverName} (${callId})`);
    } else {
      pendingCalls.delete(callId);
      this.ws.send(JSON.stringify({
        type: 'call_failed',
        payload: { reason: 'unreachable', message: 'Could not reach user' }
      }));
    }
  }

  // Receiver accepts
  acceptCall({ callId }) {
    const call = pendingCalls.get(callId);
    if (!call) return;

    // Tell the caller the call was accepted — both will join the call room
    presenceManager.sendToUser(call.callerId, {
      type: 'call_accepted',
      payload: { callId, receiverId: call.receiverId }
    });

    // Confirm to receiver too
    presenceManager.sendToUser(call.receiverId, {
      type: 'call_accepted',
      payload: { callId, callerId: call.callerId }
    });

    pendingCalls.delete(callId);
    logger.info(`Call accepted: ${callId}`);
  }

  // Receiver declines
  declineCall({ callId }) {
    const call = pendingCalls.get(callId);
    if (!call) return;

    presenceManager.sendToUser(call.callerId, {
      type: 'call_declined',
      payload: { callId }
    });

    pendingCalls.delete(callId);
    logger.info(`Call declined: ${callId}`);
  }

  // Caller cancels before receiver answers
  cancelCall({ callId }) {
    const call = pendingCalls.get(callId);
    if (!call) return;

    presenceManager.sendToUser(call.receiverId, {
      type: 'call_cancelled',
      payload: { callId }
    });

    pendingCalls.delete(callId);
    logger.info(`Call cancelled: ${callId}`);
  }
}

module.exports = SignalingHandler;