import mongoose from 'mongoose';

// docs/DATABASE.md §3.1
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 50 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    timezone: { type: String, default: 'Asia/Kolkata' },
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
    // Security question for "Forgot password" (answer normalised + bcrypt-hashed, never returned)
    securityAnswerHash: { type: String, select: false },
    hasSecurityAnswer: { type: Boolean, default: false },
    // Lockout after repeated wrong answers
    resetFailedCount: { type: Number, default: 0 },
    resetLockedUntil: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.tokenVersion;
        delete ret.securityAnswerHash;
        delete ret.resetFailedCount;
        delete ret.resetLockedUntil;
        return ret;
      },
    },
  },
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
