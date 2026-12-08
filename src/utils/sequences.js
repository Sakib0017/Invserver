const mongoose = require('mongoose');
const Counter = require('../models/Counter');

async function nextSequence(key) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const counter = await Counter.findByIdAndUpdate(
        key,
        { $inc: { seq: 1 } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      return counter.seq;
    } catch (err) {
      // A concurrent upsert can race on first creation; retry.
      if (err.code !== 11000 || attempt === 2) throw err;
    }
  }
  throw new Error('Could not generate a sequence number.');
}

async function nextTicketNo() {
  const year = new Date().getFullYear();
  const seq = await nextSequence(`requisition-${year}`);
  return `REQ-${year}-${String(seq).padStart(4, '0')}`;
}

async function nextAssetTag() {
  const year = new Date().getFullYear();
  const seq = await nextSequence(`asset-${year}`);
  return `ICT-${year}-${String(seq).padStart(4, '0')}`;
}

module.exports = { nextTicketNo, nextAssetTag, nextSequence };
