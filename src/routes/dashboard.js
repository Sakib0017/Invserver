const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/auth');
const { getDashboardStats } = require('../services/stats');

const router = express.Router();

router.get(
  '/stats',
  protect,
  asyncHandler(async (req, res) => {
    const data = await getDashboardStats(req.user);
    res.json(data);
  })
);

module.exports = router;
