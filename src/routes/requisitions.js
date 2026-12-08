const express = require('express');
const mongoose = require('mongoose');
const Requisition = require('../models/Requisition');
const Asset = require('../models/Asset');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { protect, allow } = require('../middleware/auth');
const { nextTicketNo } = require('../utils/sequences');
const { dueDateFor } = require('../utils/sla');

const router = express.Router();
router.use(protect);

const OPEN = ['pending', 'assigned', 'in_progress'];
const DONE = ['resolved', 'closed'];
const STATUSES = ['pending', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected'];

const TRANSITIONS = {
  pending: ['assigned', 'in_progress', 'rejected'],
  assigned: ['in_progress', 'pending', 'rejected'],
  in_progress: ['resolved', 'assigned', 'rejected'],
  resolved: ['closed', 'in_progress'],
  closed: ['in_progress'],
  rejected: ['pending'],
};

const ROLE_TARGETS = {
  admin: STATUSES,
  technician: ['in_progress', 'resolved'],
  employee: ['closed', 'rejected'],
};

const STATUS_MESSAGES = {
  pending: 'reopened the request',
  assigned: 'marked the request as assigned',
  in_progress: 'started working on the request',
  resolved: 'marked the request as resolved',
  closed: 'closed the request',
  rejected: 'cancelled the request',
};

const POPULATE = [
  { path: 'requester', select: 'name email role employeeId phone room avatarColor wing' },
  { path: 'assignedTo', select: 'name email avatarColor role designation phone' },
  { path: 'wing', select: 'name code color' },
  { path: 'asset', select: 'name assetTag category brand model room status condition' },
  { path: 'activity.by', select: 'name role avatarColor' },
];

const SORTABLE = new Set(['createdAt', 'dueDate', 'priority', 'status', 'ticketNo', 'updatedAt']);

function parseSort(sort) {
  const raw = String(sort || '-createdAt');
  const desc = raw.startsWith('-');
  const field = desc ? raw.slice(1) : raw;
  return SORTABLE.has(field) ? { [field]: desc ? -1 : 1 } : { createdAt: -1 };
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function scopeFor(user) {
  if (user.role === 'admin') return {};
  if (user.role === 'technician') {
    return {
      $or: [
        { requester: user._id },
        { assignedTo: user._id },
        { status: 'pending' },
      ],
    };
  }
  return { requester: user._id };
}

function canView(user, doc) {
  if (user.role === 'admin') return true;
  if (user.role === 'technician') return true;
  const requesterId = doc.requester?._id || doc.requester;
  return String(requesterId) === String(user._id);
}

async function loadPopulated(id) {
  return Requisition.findById(id).populate(POPULATE);
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      search = '',
      status = '',
      priority = '',
      category = '',
      wing = '',
      assignedTo = '',
      requester = '',
      page = '1',
      limit = '12',
      sort = '-createdAt',
    } = req.query;

    const scope = scopeFor(req.user);
    const baseAnd = [scope];

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      baseAnd.push({
        $or: [
          { ticketNo: rx },
          { title: rx },
          { description: rx },
          { room: rx },
        ],
      });
    }
    if (priority) baseAnd.push({ priority });
    if (category) baseAnd.push({ category });
    if (wing && mongoose.isValidObjectId(wing)) baseAnd.push({ wing });
    if (requester && mongoose.isValidObjectId(requester)) baseAnd.push({ requester });
    if (assignedTo === 'me') baseAnd.push({ assignedTo: req.user._id });
    else if (assignedTo && mongoose.isValidObjectId(assignedTo)) baseAnd.push({ assignedTo });
    if (assignedTo === 'unassigned') baseAnd.push({ assignedTo: null });

    const countMatch = { $and: baseAnd };
    const listAnd = [...baseAnd];
    if (status && status !== 'all') listAnd.push({ status });
    const listMatch = { $and: listAnd };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 12));

    const [items, total, countRows] = await Promise.all([
      Requisition.find(listMatch)
        .populate(POPULATE)
        .sort(parseSort(sort))
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Requisition.countDocuments(listMatch),
      Requisition.aggregate([
        { $match: countMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const counts = { all: 0, pending: 0, assigned: 0, in_progress: 0, resolved: 0, closed: 0, rejected: 0 };
    countRows.forEach((row) => {
      counts[row._id] = row.count;
      counts.all += row.count;
    });

    res.json({
      items,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum) || 1,
      limit: limitNum,
      counts,
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const {
      title,
      description,
      category,
      priority = 'medium',
      wing,
      room,
      asset,
      contactPhone,
    } = req.body || {};

    if (!title || String(title).trim().length < 4) {
      throw httpError(400, 'Please provide a short title (at least 4 characters).');
    }
    if (!description || String(description).trim().length < 10) {
      throw httpError(400, 'Please describe the problem in at least 10 characters.');
    }
    if (!Requisition.CATEGORIES.includes(category)) {
      throw httpError(400, 'Please select a valid service category.');
    }
    if (!Requisition.PRIORITIES.includes(priority)) {
      throw httpError(400, 'Please select a valid priority.');
    }

    let assetDoc = null;
    if (asset) {
      if (!mongoose.isValidObjectId(asset)) throw httpError(400, 'Invalid asset selected.');
      assetDoc = await Asset.findById(asset);
      if (!assetDoc) throw httpError(400, 'Selected asset no longer exists.');
    }

    const userWingId = req.user.wing?._id || req.user.wing;
    const wingId = wing || assetDoc?.wing || userWingId;
    if (!wingId) throw httpError(400, 'Please select the wing where the issue occurred.');

    const ticketNo = await nextTicketNo();
    const doc = await Requisition.create({
      ticketNo,
      title: String(title).trim(),
      description: String(description).trim(),
      category,
      priority,
      requester: req.user._id,
      wing: wingId,
      room: room || assetDoc?.room || req.user.room || '',
      asset: assetDoc?._id || null,
      contactPhone: contactPhone || req.user.phone || '',
      dueDate: dueDateFor(priority),
      activity: [
        {
          type: 'created',
          message: `${req.user.name} submitted this service request`,
          by: req.user._id,
        },
      ],
    });

    const populated = await loadPopulated(doc._id);
    res.status(201).json({ item: populated });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const doc = await Requisition.findById(req.params.id).populate(POPULATE);
    if (!doc) throw httpError(404, 'Requisition not found.');
    if (!canView(req.user, doc)) {
      throw httpError(403, 'You do not have permission to view this request.');
    }
    res.json({ item: doc });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const doc = await Requisition.findById(req.params.id);
    if (!doc) throw httpError(404, 'Requisition not found.');

    const isOwner = String(doc.requester) === String(req.user._id);
    if (req.user.role !== 'admin' && !(isOwner && doc.status === 'pending')) {
      throw httpError(403, 'Only the requester (while pending) or an administrator can edit this request.');
    }

    const allowed = ['title', 'description', 'category', 'priority', 'wing', 'room', 'asset', 'contactPhone'];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) {
        doc[field] = req.body[field] === '' ? null : req.body[field];
      }
    });

    if (!doc.title || !doc.description) {
      throw httpError(400, 'Title and description cannot be empty.');
    }
    if (!Requisition.CATEGORIES.includes(doc.category)) {
      throw httpError(400, 'Invalid service category.');
    }
    if (!Requisition.PRIORITIES.includes(doc.priority)) {
      throw httpError(400, 'Invalid priority.');
    }

    if (!['resolved', 'closed', 'rejected'].includes(doc.status)) {
      doc.dueDate = dueDateFor(doc.priority, doc.createdAt);
    }

    doc.activity.push({
      type: 'updated',
      message: `${req.user.name} updated the request details`,
      by: req.user._id,
    });

    await doc.save();
    const populated = await loadPopulated(doc._id);
    res.json({ item: populated });
  })
);

router.post(
  '/:id/assign',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const { technicianId, dueDate, note } = req.body || {};
    if (!technicianId) throw httpError(400, 'Please select a technician.');

    const technician = await User.findOne({
      _id: technicianId,
      role: 'technician',
      isActive: true,
    });
    if (!technician) throw httpError(400, 'Selected technician is not available.');

    const doc = await Requisition.findById(req.params.id);
    if (!doc) throw httpError(404, 'Requisition not found.');
    if (['resolved', 'closed', 'rejected'].includes(doc.status)) {
      throw httpError(400, 'This request can no longer be assigned.');
    }

    doc.assignedTo = technician._id;
    if (doc.status === 'pending') doc.status = 'assigned';
    if (dueDate) doc.dueDate = new Date(dueDate);

    doc.activity.push({
      type: 'assigned',
      message: `Assigned to ${technician.name}${note ? ` — ${note}` : ''}`,
      by: req.user._id,
      meta: { technicianId: technician._id },
    });

    await doc.save();
    const populated = await loadPopulated(doc._id);
    res.json({ item: populated });
  })
);

router.post(
  '/:id/claim',
  allow('technician'),
  asyncHandler(async (req, res) => {
    const doc = await Requisition.findById(req.params.id);
    if (!doc) throw httpError(404, 'Requisition not found.');
    if (doc.assignedTo) throw httpError(400, 'This request is already assigned to a technician.');
    if (doc.status !== 'pending') throw httpError(400, 'Only pending requests can be claimed.');

    doc.assignedTo = req.user._id;
    doc.status = 'assigned';
    doc.activity.push({
      type: 'claimed',
      message: `${req.user.name} claimed this request`,
      by: req.user._id,
    });

    await doc.save();
    const populated = await loadPopulated(doc._id);
    res.json({ item: populated });
  })
);

router.post(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const { status, note = '', resolution = '' } = req.body || {};
    if (!STATUSES.includes(status)) throw httpError(400, 'Invalid status supplied.');

    const doc = await Requisition.findById(req.params.id);
    if (!doc) throw httpError(404, 'Requisition not found.');

    if (!canView(req.user, doc)) {
      throw httpError(403, 'You do not have permission to update this request.');
    }

    if (req.user.role === 'technician') {
      if (String(doc.assignedTo || '') !== String(req.user._id)) {
        throw httpError(403, 'This request is not assigned to you.');
      }
    }

    if (req.user.role === 'employee') {
      if (String(doc.requester) !== String(req.user._id)) {
        throw httpError(403, 'You can only update your own requests.');
      }
    }

    const allowedTargets = ROLE_TARGETS[req.user.role] || [];
    if (!allowedTargets.includes(status)) {
      throw httpError(403, `A ${req.user.role} cannot set the status to ${status}.`);
    }

    const previousStatus = doc.status;
    const nextStatuses = TRANSITIONS[previousStatus] || [];
    if (!nextStatuses.includes(status)) {
      throw httpError(400, `Cannot move a request from "${previousStatus}" to "${status}".`);
    }

    if (status === 'assigned' && !doc.assignedTo) {
      throw httpError(400, 'Assign a technician before setting this status.');
    }

    if (status === 'resolved') {
      const text = String(resolution || doc.resolution || '').trim();
      if (!text) throw httpError(400, 'Please add a short resolution note before resolving.');
      doc.resolution = text;
      doc.resolvedAt = new Date();
    }

    if (status === 'in_progress' && !doc.startedAt) {
      doc.startedAt = new Date();
    }

    if (status === 'closed') {
      doc.closedAt = new Date();
      if (!doc.resolvedAt) doc.resolvedAt = new Date();
    }

    if (status === 'pending') {
      doc.resolvedAt = null;
      doc.closedAt = null;
      doc.startedAt = null;
    }

    doc.status = status;
    doc.activity.push({
      type: 'status',
      message: `${req.user.name} ${STATUS_MESSAGES[status]}${note ? ` — ${note}` : ''}`,
      by: req.user._id,
      meta: { status, previousStatus },
    });

    await doc.save();
    const populated = await loadPopulated(doc._id);
    res.json({ item: populated });
  })
);

router.post(
  '/:id/comments',
  asyncHandler(async (req, res) => {
    const { message } = req.body || {};
    if (!message || !String(message).trim()) {
      throw httpError(400, 'Comment cannot be empty.');
    }
    if (String(message).length > 2000) {
      throw httpError(400, 'Comment is too long (maximum 2000 characters).');
    }

    const doc = await Requisition.findById(req.params.id);
    if (!doc) throw httpError(404, 'Requisition not found.');
    if (!canView(req.user, doc)) {
      throw httpError(403, 'You do not have permission to comment on this request.');
    }

    doc.activity.push({
      type: 'comment',
      message: String(message).trim(),
      by: req.user._id,
    });

    await doc.save();
    const populated = await loadPopulated(doc._id);
    res.status(201).json({ item: populated });
  })
);

router.post(
  '/:id/feedback',
  asyncHandler(async (req, res) => {
    const { rating, comment = '' } = req.body || {};
    const numeric = Number(rating);
    if (!Number.isInteger(numeric) || numeric < 1 || numeric > 5) {
      throw httpError(400, 'Please provide a rating between 1 and 5.');
    }

    const doc = await Requisition.findById(req.params.id);
    if (!doc) throw httpError(404, 'Requisition not found.');
    if (String(doc.requester) !== String(req.user._id)) {
      throw httpError(403, 'Only the requester can leave feedback.');
    }
    if (!DONE.includes(doc.status)) {
      throw httpError(400, 'Feedback can be submitted after the request is resolved.');
    }

    doc.feedback = { rating: numeric, comment: String(comment).trim(), at: new Date() };
    doc.activity.push({
      type: 'feedback',
      message: `${req.user.name} rated the service ${numeric}/5${comment ? ` — ${comment}` : ''}`,
      by: req.user._id,
      meta: { rating: numeric },
    });

    await doc.save();
    const populated = await loadPopulated(doc._id);
    res.json({ item: populated });
  })
);

router.delete(
  '/:id',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const doc = await Requisition.findById(req.params.id);
    if (!doc) throw httpError(404, 'Requisition not found.');
    await doc.deleteOne();
    res.json({ message: 'Requisition deleted.' });
  })
);

module.exports = router;
