const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { protect, allow } = require('../middleware/auth');
const { getReportSummary } = require('../services/stats');

const router = express.Router();

router.get(
  '/summary',
  protect,
  allow('admin', 'technician'),
  asyncHandler(async (req, res) => {
    const data = await getReportSummary(req.query);
    res.json(data);
  })
);

module.exports = router;
