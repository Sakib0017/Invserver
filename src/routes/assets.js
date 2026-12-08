const express = require('express');
const mongoose = require('mongoose');
const Asset = require('../models/Asset');
const Requisition = require('../models/Requisition');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { protect, allow } = require('../middleware/auth');
const { nextAssetTag } = require('../utils/sequences');

const router = express.Router();
router.use(protect);

const SORTABLE = new Set([
  'createdAt',
  'assetTag',
  'name',
  'category',
  'status',
  'warrantyExpiry',
  'purchaseDate',
  'price',
]);

function parseSort(sort) {
  const raw = String(sort || '-createdAt');
  const desc = raw.startsWith('-');
  const field = desc ? raw.slice(1) : raw;
  return SORTABLE.has(field) ? { [field]: desc ? -1 : 1 } : { createdAt: -1 };
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const in60 = new Date(now);
    in60.setDate(in60.getDate() + 60);

    const [total, statusRows, categoryRows, warrantyExpiring] = await Promise.all([
      Asset.countDocuments(),
      Asset.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Asset.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
      Asset.countDocuments({ warrantyExpiry: { $gte: now, $lte: in60 } }),
    ]);

    const byStatus = {};
    statusRows.forEach((row) => {
      byStatus[row._id] = row.count;
    });
    const byCategory = {};
    categoryRows.forEach((row) => {
      byCategory[row._id] = row.count;
    });

    res.json({ total, byStatus, byCategory, warrantyExpiring });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      search = '',
      wing = '',
      room = '',
      category = '',
      status = '',
      condition = '',
      assignedTo = '',
      unassigned = '',
      page = '1',
      limit = '12',
      sort = '-createdAt',
    } = req.query;

    const query = {};

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { assetTag: rx },
        { name: rx },
        { serialNumber: rx },
        { brand: rx },
        { model: rx },
        { room: rx },
      ];
    }
    if (wing && mongoose.isValidObjectId(wing)) query.wing = wing;
    if (room) query.room = room;
    if (category) query.category = category;
    if (status) query.status = status;
    if (condition) query.condition = condition;
    if (assignedTo === 'me') query.assignedTo = req.user._id;
    else if (assignedTo && mongoose.isValidObjectId(assignedTo)) query.assignedTo = assignedTo;
    if (unassigned === 'true') query.assignedTo = null;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(500, Math.max(1, parseInt(limit, 10) || 12));

    const [items, total] = await Promise.all([
      Asset.find(query)
        .populate('wing', 'name code color')
        .populate('assignedTo', 'name email avatarColor designation')
        .sort(parseSort(sort))
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Asset.countDocuments(query),
    ]);

    res.json({
      items,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum) || 1,
      limit: limitNum,
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const asset = await Asset.findById(req.params.id)
      .populate('wing', 'name code color')
      .populate('assignedTo', 'name email avatarColor designation phone')
      .populate('createdBy', 'name');
    if (!asset) throw httpError(404, 'Asset not found.');

    const requisitions = await Requisition.find({ asset: asset._id })
      .select('ticketNo title status priority createdAt')
      .sort('-createdAt')
      .limit(10);

    res.json({ item: asset, requisitions });
  })
);

router.post(
  '/',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    if (!body.name || !body.category) {
      throw httpError(400, 'Asset name and category are required.');
    }
    if (!body.wing) throw httpError(400, 'Wing is required.');
    if (!Asset.CATEGORIES.includes(body.category)) {
      throw httpError(400, 'Invalid asset category.');
    }

    const assetTag = body.assetTag ? String(body.assetTag).toUpperCase().trim() : await nextAssetTag();

    const asset = await Asset.create({
      assetTag,
      name: body.name,
      category: body.category,
      brand: body.brand,
      model: body.model,
      serialNumber: body.serialNumber,
      status: body.status,
      condition: body.condition,
      purchaseDate: body.purchaseDate || null,
      warrantyExpiry: body.warrantyExpiry || null,
      price: body.price || 0,
      wing: body.wing,
      room: body.room,
      assignedTo: body.assignedTo || null,
      specs: body.specs,
      notes: body.notes,
      createdBy: req.user._id,
    });

    const populated = await Asset.findById(asset._id)
      .populate('wing', 'name code color')
      .populate('assignedTo', 'name email avatarColor designation');

    res.status(201).json({ item: populated });
  })
);

router.patch(
  '/:id',
  allow('admin', 'technician'),
  asyncHandler(async (req, res) => {
    const allowed = [
      'assetTag',
      'name',
      'category',
      'brand',
      'model',
      'serialNumber',
      'status',
      'condition',
      'purchaseDate',
      'warrantyExpiry',
      'price',
      'wing',
      'room',
      'assignedTo',
      'specs',
      'notes',
    ];
    const updates = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field] === '' ? null : req.body[field];
      }
    });
    if (updates.assetTag) updates.assetTag = String(updates.assetTag).toUpperCase().trim();

    const asset = await Asset.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    })
      .populate('wing', 'name code color')
      .populate('assignedTo', 'name email avatarColor designation');

    if (!asset) throw httpError(404, 'Asset not found.');
    res.json({ item: asset });
  })
);

router.delete(
  '/:id',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const asset = await Asset.findById(req.params.id);
    if (!asset) throw httpError(404, 'Asset not found.');

    const linked = await Requisition.countDocuments({ asset: asset._id });
    if (linked) {
      throw httpError(
        400,
        'This asset is linked to service requisitions. Mark it as retired instead of deleting it.'
      );
    }

    await asset.deleteOne();
    res.json({ message: 'Asset deleted.' });
  })
);

module.exports = router;
