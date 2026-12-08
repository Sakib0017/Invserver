const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const config = require('../config');
const { seedDatabase } = require('../seed/seedData');

const router = express.Router();

router.post(
  '/',
  asyncHandler(async (req, res) => {
    if (!config.seedKey) {
      throw httpError(
        403,
        'Database seeding is disabled. Set the SEED_KEY environment variable in Vercel, then redeploy.'
      );
    }

    const key = req.headers['x-seed-key'] || req.query.key;
    if (!key || key !== config.seedKey) {
      throw httpError(401, 'Invalid seed key.');
    }

    const result = await seedDatabase({ reset: req.body?.reset !== false });
    res.json(result);
  })
);

module.exports = router;
