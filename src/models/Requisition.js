const mongoose = require('mongoose');

const REQUISITION_CATEGORIES = [
  'printer_servicing',
  'cpu_servicing',
  'scanner_servicing',
  'internet_issue',
  'network_issue',
  'software_issue',
  'hardware_failure',
  'projector_issue',
  'other',
];

const STATUSES = ['pending', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];

const activitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['created', 'updated', 'assigned', 'claimed', 'status', 'comment', 'feedback', 'system'],
      default: 'system',
    },
    message: { type: String, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    meta: { type: mongoose.Schema.Types.Mixed },
    at: { type: Date, default: Date.now },
  },
  { _id: true }
);

const feedbackSchema = new mongoose.Schema(
  {
    rating: { type: Number, min: 1, max: 5 },
    comment: { type: String, trim: true, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const requisitionSchema = new mongoose.Schema(
  {
    ticketNo: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: [true, 'Request title is required'], trim: true },
    description: {
      type: String,
      required: [true, 'Please describe the problem'],
      trim: true,
    },
    category: {
      type: String,
      enum: REQUISITION_CATEGORIES,
      required: [true, 'Service category is required'],
    },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    status: { type: String, enum: STATUSES, default: 'pending' },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    wing: { type: mongoose.Schema.Types.ObjectId, ref: 'Wing', required: true },
    room: { type: String, trim: true, default: '' },
    asset: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', default: null },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    contactPhone: { type: String, trim: true, default: '' },
    dueDate: { type: Date },
    startedAt: { type: Date },
    resolvedAt: { type: Date },
    closedAt: { type: Date },
    resolution: { type: String, trim: true, default: '' },
    feedback: { type: feedbackSchema, default: null },
    activity: { type: [activitySchema], default: [] },
  },
  { timestamps: true }
);

requisitionSchema.index({ status: 1, createdAt: -1 });
requisitionSchema.index({ requester: 1 });
requisitionSchema.index({ assignedTo: 1 });
requisitionSchema.index({ dueDate: 1 });

requisitionSchema.statics.CATEGORIES = REQUISITION_CATEGORIES;
requisitionSchema.statics.STATUSES = STATUSES;
requisitionSchema.statics.PRIORITIES = PRIORITIES;

module.exports = mongoose.model('Requisition', requisitionSchema);
