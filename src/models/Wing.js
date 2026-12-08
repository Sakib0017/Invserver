const mongoose = require('mongoose');

const wingSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Wing name is required'], unique: true, trim: true },
    code: {
      type: String,
      required: [true, 'Wing code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    floor: { type: String, default: '', trim: true },
    head: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    color: { type: String, default: '#4f46e5' },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Wing', wingSchema);
