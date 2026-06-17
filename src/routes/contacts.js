const express = require('express');
const router  = express.Router();
const User    = require('../models/User');
const Contact = require('../models/Contact');
const { protect } = require('../middleware/auth');
const logger  = require('../config/logger');

// All contact routes require login
router.use(protect);

// ── ADD a contact by phone number or email ──────────────
// POST /api/contacts/add  { query: "9876543210" or "friend@email.com" }
router.post('/add', async (req, res) => {
  try {
    const { query, nickname } = req.body;
    if (!query?.trim()) {
      return res.status(400).json({ error: 'Phone number or email required' });
    }

    const search = query.trim().toLowerCase();

    // Find the user to add — by email OR phone number
    const targetUser = await User.findOne({
      $or: [
        { email: search },
        { phoneNumber: query.trim() }
      ]
    });

    if (!targetUser) {
      return res.status(404).json({ error: 'No SwarSetu user found with that phone/email' });
    }

    // Can't add yourself
    if (targetUser._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: "You can't add yourself" });
    }

    // Check if already added
    const existing = await Contact.findOne({
      owner:       req.user._id,
      contactUser: targetUser._id
    });
    if (existing) {
      return res.status(400).json({ error: 'Contact already added' });
    }

    // Create contact
    const contact = await Contact.create({
      owner:       req.user._id,
      contactUser: targetUser._id,
      nickname:    nickname?.trim() || ''
    });

    logger.info(`${req.user.name} added contact ${targetUser.name}`);

    res.status(201).json({
      message: 'Contact added',
      contact: {
        id:       contact._id,
        nickname: contact.nickname,
        user:     targetUser.toPublicJSON()
      }
    });

  } catch (err) {
    logger.error(`Add contact error: ${err.message}`);
    res.status(500).json({ error: 'Could not add contact' });
  }
});

// ── LIST all contacts ───────────────────────────────────
// GET /api/contacts
router.get('/', async (req, res) => {
  try {
    const contacts = await Contact.find({ owner: req.user._id })
      .populate('contactUser')
      .sort({ createdAt: -1 });

    const list = contacts
      .filter(c => c.contactUser) // skip if contact user was deleted
      .map(c => ({
        id:          c._id,
        nickname:    c.nickname,
        isFavourite: c.isFavourite,
        isBlocked:   c.isBlocked,
        user:        c.contactUser.toPublicJSON()
      }));

    res.json({ contacts: list });

  } catch (err) {
    logger.error(`List contacts error: ${err.message}`);
    res.status(500).json({ error: 'Could not load contacts' });
  }
});

// ── REMOVE a contact ────────────────────────────────────
// DELETE /api/contacts/:contactId
router.delete('/:contactId', async (req, res) => {
  try {
    const contact = await Contact.findOneAndDelete({
      _id:   req.params.contactId,
      owner: req.user._id
    });

    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }

    res.json({ message: 'Contact removed' });

  } catch (err) {
    logger.error(`Remove contact error: ${err.message}`);
    res.status(500).json({ error: 'Could not remove contact' });
  }
});

// ── TOGGLE favourite ────────────────────────────────────
// PATCH /api/contacts/:contactId/favourite
router.patch('/:contactId/favourite', async (req, res) => {
  try {
    const contact = await Contact.findOne({
      _id:   req.params.contactId,
      owner: req.user._id
    });

    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }

    contact.isFavourite = !contact.isFavourite;
    await contact.save();

    res.json({ message: 'Updated', isFavourite: contact.isFavourite });

  } catch (err) {
    logger.error(`Favourite toggle error: ${err.message}`);
    res.status(500).json({ error: 'Could not update contact' });
  }
});

module.exports = router;