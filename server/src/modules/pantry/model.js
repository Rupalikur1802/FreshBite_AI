import mongoose from 'mongoose';
import { CATEGORY_VALUES, UNITS, STATUSES } from './constants.js';
import { normalizeName } from './normalize.js';

// docs/DATABASE.md §3.3
const groceryItemSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
    normalizedName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0.001 },
    unit: { type: String, required: true, enum: UNITS },
    category: { type: String, required: true, enum: CATEGORY_VALUES },
    // Calendar date, stored as UTC midnight of that date
    expiryDate: { type: Date, required: true },
    status: { type: String, enum: STATUSES, default: 'active' },
    statusChangedAt: { type: Date },
    notes: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { timestamps: true },
);

groceryItemSchema.index({ userId: 1, status: 1, expiryDate: 1 });
groceryItemSchema.index({ userId: 1, category: 1 });
groceryItemSchema.index({ userId: 1, normalizedName: 1 });

// Keep normalizedName in sync with name on every save.
groceryItemSchema.pre('validate', function setNormalizedName(next) {
  if (this.isModified('name') || !this.normalizedName) this.normalizedName = normalizeName(this.name);
  next();
});

export const GroceryItem = mongoose.models.GroceryItem || mongoose.model('GroceryItem', groceryItemSchema);
