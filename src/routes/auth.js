const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const config = require('../config');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { protect } = require('../middleware/auth');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Please try again in a few minutes.' },
});

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    if (config.isProduction && !process.env.JWT_SECRET) {
      throw httpError(
        503,
        'Authentication is not configured. Set JWT_SECRET in Vercel environment variables and redeploy.'
      );
    }

    const { email, password } = req.body || {};
    if (!email || !password) {
      throw httpError(400, 'Email and password are required.');
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() })
      .select('+password')
      .populate('wing', 'name code color');

    if (!user || !(await user.comparePassword(password))) {
      throw httpError(401, 'Invalid email or password.');
    }
    if (!user.isActive) {
      throw httpError(403, 'Your account has been deactivated. Contact the ICT administrator.');
    }

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    res.json({ token: signToken(user), user: user.toSafeJSON() });
  })
);

router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user.toSafeJSON() });
  })
);

router.patch(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    const allowed = ['name', 'phone', 'room', 'designation', 'avatarColor'];
    const updates = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    if (updates.name !== undefined && !String(updates.name).trim()) {
      throw httpError(400, 'Name cannot be empty.');
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).populate('wing', 'name code color');

    res.json({ user: user.toSafeJSON() });
  })
);

router.patch(
  '/me/password',
  protect,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      throw httpError(400, 'Current password and new password are required.');
    }
    if (String(newPassword).length < 6) {
      throw httpError(400, 'New password must be at least 6 characters.');
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword))) {
      throw httpError(400, 'Current password is incorrect.');
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password updated successfully.' });
  })
);

module.exports = router;
