const express = require('express');
const Room = require('../models/Room');
const Wing = require('../models/Wing');
const Asset = require('../models/Asset');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { protect, allow } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { wing = '' } = req.query;
    const query = {};
    if (wing) query.wing = wing;

    const items = await Room.find(query)
      .populate('wing', 'name code color floor')
      .sort('roomNumber');
    res.json({ items });
  })
);

router.post(
  '/',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const { roomNumber, wing, floor, type, capacity, notes } = req.body || {};
    if (!roomNumber || !wing) throw httpError(400, 'Room number and wing are required.');

    const wingDoc = await Wing.findById(wing);
    if (!wingDoc) throw httpError(400, 'Selected wing does not exist.');

    const room = await Room.create({
      roomNumber,
      wing,
      floor: floor || wingDoc.floor,
      type,
      capacity,
      notes,
    });

    const populated = await Room.findById(room._id).populate('wing', 'name code color floor');
    res.status(201).json({ item: populated });
  })
);

router.patch(
  '/:id',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const allowed = ['roomNumber', 'wing', 'floor', 'type', 'capacity', 'notes'];
    const updates = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const room = await Room.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('wing', 'name code color floor');

    if (!room) throw httpError(404, 'Room not found.');
    res.json({ item: room });
  })
);

router.delete(
  '/:id',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const room = await Room.findById(req.params.id);
    if (!room) throw httpError(404, 'Room not found.');

    const [assets, employees] = await Promise.all([
      Asset.countDocuments({ wing: room.wing, room: room.roomNumber }),
      User.countDocuments({ wing: room.wing, room: room.roomNumber }),
    ]);

    if (assets || employees) {
      throw httpError(
        400,
        'This room still has assets or employees assigned. Move them before deleting the room.'
      );
    }

    await room.deleteOne();
    res.json({ message: 'Room deleted.' });
  })
);

module.exports = router;
