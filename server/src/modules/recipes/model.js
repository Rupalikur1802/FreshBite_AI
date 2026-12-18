import mongoose from 'mongoose';
import { SOURCES } from './constants.js';

// docs/DATABASE.md §3.5. One collection for per-user AI recipes and (later) the public seeded library.
const ingredientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true },
    quantity: { type: String, default: '' },
    optional: { type: Boolean, default: false },
    fromPantry: { type: Boolean, default: false },
    groceryItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroceryItem', default: null },
    expiringSoon: { type: Boolean, default: false }, // snapshot at suggestion time
  },
  { _id: false },
);

const recipeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isPublic: { type: Boolean, default: false },
    source: { type: String, enum: SOURCES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    cuisine: { type: String, trim: true, default: '' },
    dietTags: { type: [String], default: [] },
    ingredients: { type: [ingredientSchema], default: [] },
    steps: { type: [String], default: [] },
    cookTimeMinutes: { type: Number, min: 0 },
    servings: { type: Number, min: 1 },
    searchText: { type: String, default: '' }, // BM25 field (Phase 6)
    contentHash: { type: String, required: true },
    basedOnItems: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    isSaved: { type: Boolean, default: false },
    // Filled in Phase 6 (embeddings) / Phase 7 (seeding)
    embedding: { type: [Number], select: false },
    embeddingModel: { type: String },
    externalId: { type: String },
    seedBatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'SeedBatch' },
  },
  { timestamps: true },
);

recipeSchema.index({ userId: 1, createdAt: -1 });
recipeSchema.index({ userId: 1, isSaved: 1 });
recipeSchema.index({ userId: 1, contentHash: 1 });

export const Recipe = mongoose.models.Recipe || mongoose.model('Recipe', recipeSchema);
