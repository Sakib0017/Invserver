const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config');
const { httpError } = require('../utils/httpError');

async function protect(req, res, next) {
  try {
    if (config.isProduction && !process.env.JWT_SECRET) {
      throw httpError(
        503,
        'Authentication is not configured. Set JWT_SECRET in Vercel environment variables and redeploy.'
      );
    }

    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw httpError(401, 'Authentication required. Please sign in.');

    const decoded = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(decoded.id).populate('wing', 'name code color');
    if (!user) throw httpError(401, 'This account no longer exists.');
    if (!user.isActive) throw httpError(403, 'Your account has been deactivated. Contact the ICT administrator.');

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function allow(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(httpError(401, 'Authentication required.'));
    if (!roles.includes(req.user.role)) {
      return next(httpError(403, 'You do not have permission to perform this action.'));
    }
    return next();
  };
}

module.exports = { protect, allow };
