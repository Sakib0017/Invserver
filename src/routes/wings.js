const express = require('express');
const Wing = require('../models/Wing');
const Room = require('../models/Room');
const Asset = require('../models/Asset');
const User = require('../models/User');
const Requisition = require('../models/Requisition');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { protect, allow } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const OPEN = ['pending', 'assigned', 'in_progress'];

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const wings = await Wing.find().sort('order name').lean();

    const [assetRows, roomRows, userRows, ticketRows] = await Promise.all([
      Asset.aggregate([{ $group: { _id: '$wing', count: { $sum: 1 } } }]),
      Room.aggregate([{ $group: { _id: '$wing', count: { $sum: 1 } } }]),
      User.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$wing', count: { $sum: 1 } } }]),
      Requisition.aggregate([
        { $match: { status: { $in: OPEN } } },
        { $group: { _id: '$wing', count: { $sum: 1 } } },
      ]),
    ]);

    const map = (rows) => {
      const result = {};
      rows.forEach((row) => {
        if (row._id) result[String(row._id)] = row.count;
      });
      return result;
    };
    const assets = map(assetRows);
    const rooms = map(roomRows);
    const employees = map(userRows);
    const openTickets = map(ticketRows);

    const items = wings.map((wing) => ({
      ...wing,
      assetCount: assets[String(wing._id)] || 0,
      roomCount: rooms[String(wing._id)] || 0,
      employeeCount: employees[String(wing._id)] || 0,
      openTicketCount: openTickets[String(wing._id)] || 0,
    }));

    res.json({ items });
  })
);

router.post(
  '/',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const { name, code, floor, head, description, color, order } = req.body || {};
    if (!name || !code) throw httpError(400, 'Wing name and code are required.');

    const wing = await Wing.create({
      name,
      code,
      floor,
      head,
      description,
      color,
      order,
    });
    res.status(201).json({ item: wing });
  })
);

router.patch(
  '/:id',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const allowed = ['name', 'code', 'floor', 'head', 'description', 'color', 'order'];
    const updates = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const wing = await Wing.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!wing) throw httpError(404, 'Wing not found.');
    res.json({ item: wing });
  })
);

router.delete(
  '/:id',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const wing = await Wing.findById(req.params.id);
    if (!wing) throw httpError(404, 'Wing not found.');

    const [assets, rooms, users, tickets] = await Promise.all([
      Asset.countDocuments({ wing: wing._id }),
      Room.countDocuments({ wing: wing._id }),
      User.countDocuments({ wing: wing._id }),
      Requisition.countDocuments({ wing: wing._id }),
    ]);

    if (assets || rooms || users || tickets) {
      throw httpError(
        400,
        'This wing still has rooms, assets, employees or requisitions linked to it. Reassign or remove them first.'
      );
    }

    await wing.deleteOne();
    res.json({ message: 'Wing deleted.' });
  })
);

module.exports = router;
