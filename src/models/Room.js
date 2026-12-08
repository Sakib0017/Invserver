const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    roomNumber: { type: String, required: [true, 'Room number is required'], trim: true },
    wing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Wing',
      required: [true, 'Wing is required'],
    },
    floor: { type: String, default: '', trim: true },
    type: {
      type: String,
      enum: ['office', 'lab', 'server_room', 'storage', 'reception', 'meeting_room'],
      default: 'office',
    },
    capacity: { type: Number, default: 0 },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

roomSchema.index({ wing: 1, roomNumber: 1 }, { unique: true });

module.exports = mongoose.model('Room', roomSchema);
