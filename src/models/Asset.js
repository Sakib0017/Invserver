const mongoose = require('mongoose');

const ASSET_CATEGORIES = [
  'desktop',
  'laptop',
  'printer',
  'scanner',
  'monitor',
  'ups',
  'router',
  'switch',
  'projector',
  'photocopier',
  'server',
  'accessory',
  'other',
];

const assetSchema = new mongoose.Schema(
  {
    assetTag: {
      type: String,
      required: [true, 'Asset tag is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: { type: String, required: [true, 'Asset name is required'], trim: true },
    category: {
      type: String,
      enum: ASSET_CATEGORIES,
      required: [true, 'Asset category is required'],
    },
    brand: { type: String, trim: true, default: '' },
    model: { type: String, trim: true, default: '' },
    serialNumber: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['in_use', 'in_stock', 'under_repair', 'retired', 'lost'],
      default: 'in_use',
    },
    condition: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor'],
      default: 'good',
    },
    purchaseDate: { type: Date },
    warrantyExpiry: { type: Date },
    price: { type: Number, default: 0, min: 0 },
    wing: { type: mongoose.Schema.Types.ObjectId, ref: 'Wing', required: true },
    room: { type: String, trim: true, default: '' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    specs: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

assetSchema.index({ name: 'text', assetTag: 'text', serialNumber: 'text', brand: 'text', model: 'text' });
assetSchema.index({ wing: 1, room: 1 });
assetSchema.index({ status: 1 });

assetSchema.statics.CATEGORIES = ASSET_CATEGORIES;

module.exports = mongoose.model('Asset', assetSchema);
