import mongoose from 'mongoose';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// docs/DATABASE.md §3.4: reminders shown under the bell
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    groceryItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroceryItem', required: true },
    type: { type: String, enum: ['expiring_soon', 'expired'], required: true },
    message: { type: String, required: true },
    dateKey: { type: String, required: true }, // YYYY-MM-DD in the user's timezone
    read: { type: Boolean, default: false },
    expiresAt: { type: Date, default: () => new Date(Date.now() + THIRTY_DAYS_MS) },
  },
  { timestamps: true },
);

// One reminder per item, per type, per day
notificationSchema.index({ userId: 1, groceryItemId: 1, type: 1, dateKey: 1 }, { unique: true });
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
