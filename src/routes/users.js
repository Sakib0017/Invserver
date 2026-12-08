const express = require('express');
const User = require('../models/User');
const Wing = require('../models/Wing');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { protect, allow } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const USER_FIELDS = 'name email role employeeId designation phone room avatarColor isActive wing lastLoginAt createdAt';

router.get(
  '/',
  allow('admin', 'technician'),
  asyncHandler(async (req, res) => {
    const { search = '', role = '', wing = '', status = '', page = '1', limit = '20' } = req.query;
    const query = {};

    if (search) {
      const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: rx }, { email: rx }, { employeeId: rx }, { designation: rx }, { phone: rx }];
    }
    if (role) query.role = role;
    if (wing) query.wing = wing;
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 20));

    const [items, total] = await Promise.all([
      User.find(query)
        .select(USER_FIELDS)
        .populate('wing', 'name code color')
        .sort('name')
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      User.countDocuments(query),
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
  '/technicians',
  allow('admin', 'technician'),
  asyncHandler(async (req, res) => {
    const items = await User.find({ role: 'technician', isActive: true })
      .select('name email avatarColor designation phone')
      .sort('name');
    res.json({ items });
  })
);

router.get(
  '/:id',
  allow('admin', 'technician'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id)
      .select(USER_FIELDS)
      .populate('wing', 'name code color');
    if (!user) throw httpError(404, 'Employee not found.');
    res.json({ item: user });
  })
);

router.post(
  '/',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const {
      name,
      email,
      password,
      role = 'employee',
      employeeId,
      designation,
      phone,
      wing,
      room,
      avatarColor,
    } = req.body || {};

    if (!name || !email || !password) {
      throw httpError(400, 'Name, email and password are required.');
    }
    if (String(password).length < 6) {
      throw httpError(400, 'Password must be at least 6 characters.');
    }
    if (!['admin', 'technician', 'employee'].includes(role)) {
      throw httpError(400, 'Invalid role supplied.');
    }
    if (wing) {
      const exists = await Wing.exists({ _id: wing });
      if (!exists) throw httpError(400, 'Selected wing does not exist.');
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) throw httpError(409, 'An account with this email already exists.');

    const user = await User.create({
      name,
      email,
      password,
      role,
      employeeId: employeeId || undefined,
      designation,
      phone,
      wing: wing || null,
      room,
      avatarColor,
    });

    const populated = await User.findById(user._id)
      .select(USER_FIELDS)
      .populate('wing', 'name code color');

    res.status(201).json({ item: populated });
  })
);

router.patch(
  '/:id',
  allow('admin'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id).select('+password');
    if (!user) throw httpError(404, 'Employee not found.');

    const allowed = [
      'name',
      'email',
      'role',
      'employeeId',
      'designation',
      'phone',
      'wing',
      'room',
      'avatarColor',
      'isActive',
    ];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) user[field] = req.body[field];
    });

    if (req.body.password) {
      if (String(req.body.password).length < 6) {
        throw httpError(400, 'Password must be at least 6 characters.');
      }
      user.password = req.body.password;
    }

    if (req.body.wing) {
      const exists = await Wing.exists({ _id: req.body.wing });
      if (!exists) throw httpError(400, 'Selected wing does not exist.');
    }

    if (String(user._id) === String(req.user._id) && req.body.isActive === false) {
      throw httpError(400, 'You cannot deactivate your own account.');
    }

    await user.save();

    const populated = await User.findById(user._id)
      .select(USER_FIELDS)
      .populate('wing', 'name code color');

    res.json({ item: populated });
  })
);

router.delete(
  '/:id',
  allow('admin'),
  asyncHandler(async (req, res) => {
    if (String(req.params.id) === String(req.user._id)) {
      throw httpError(400, 'You cannot deactivate your own account.');
    }
    const user = await User.findById(req.params.id);
    if (!user) throw httpError(404, 'Employee not found.');

    user.isActive = false;
    await user.save({ validateBeforeSave: false });

    res.json({ message: 'Employee account deactivated.', item: user.toSafeJSON() });
  })
);

module.exports = router;
