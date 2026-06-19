const express = require('express');
const router  = express.Router();
const Call    = require('../models/Call');
const { protect } = require('../middleware/auth');
const logger  = require('../config/logger');

router.use(protect);

// ── GET /api/calls — call history for logged-in user ────
router.get('/', async (req, res) => {
  try {
    // Calls where the user was either caller or receiver
    const calls = await Call.find({
      $or: [
        { caller: req.user._id },
        { receiver: req.user._id }
      ]
    })
    .sort({ createdAt: -1 })
    .limit(100)
    .select('-transcript'); // don't send full transcript in the list

    // Format each call relative to the current user
    const history = calls.map(c => {
      const iAmCaller = c.caller?.toString() === req.user._id.toString();
      return {
        id:           c._id,
        callId:       c.callId,
        direction:    iAmCaller ? 'outgoing' : 'incoming',
        otherName:    iAmCaller ? c.receiverName : c.callerName,
        otherLang:    iAmCaller ? c.receiverLang : c.callerLang,
        status:       c.status,
        duration:     c.duration,
        startedAt:    c.startedAt,
        createdAt:    c.createdAt
      };
    });

    res.json({ calls: history });

  } catch (err) {
    logger.error(`Call history error: ${err.message}`);
    res.status(500).json({ error: 'Could not load call history' });
  }
});

// ── GET /api/calls/:callId/transcript — one call's transcript ──
router.get('/:id/transcript', async (req, res) => {
  try {
    const call = await Call.findById(req.params.id);

    if (!call) {
      return res.status(404).json({ error: 'Call not found' });
    }

    // Only participants can view the transcript
    const isParticipant =
      call.caller?.toString()   === req.user._id.toString() ||
      call.receiver?.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ error: 'Not allowed' });
    }

    res.json({
      call: {
        id:         call._id,
        callId:     call.callId,
        callerName: call.callerName,
        receiverName: call.receiverName,
        duration:   call.duration,
        startedAt:  call.startedAt,
        transcript: call.transcript
      }
    });

  } catch (err) {
    logger.error(`Transcript error: ${err.message}`);
    res.status(500).json({ error: 'Could not load transcript' });
  }
});

// ── DELETE /api/calls/:id — delete a call from history ──
router.delete('/:id', async (req, res) => {
  try {
    const call = await Call.findById(req.params.id);
    if (!call) return res.status(404).json({ error: 'Call not found' });

    const isParticipant =
      call.caller?.toString()   === req.user._id.toString() ||
      call.receiver?.toString() === req.user._id.toString();

    if (!isParticipant) {
      return res.status(403).json({ error: 'Not allowed' });
    }

    await Call.findByIdAndDelete(req.params.id);
    res.json({ message: 'Call deleted' });

  } catch (err) {
    res.status(500).json({ error: 'Could not delete call' });
  }
});

module.exports = router;