import { z } from 'zod';
import { DIET_TAGS, MAX_SUGGESTIONS } from './constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid item id');

// POST /recipes/suggest (docs/API.md §7)
export const suggestBodySchema = z
  .object({
    count: z.coerce.number().int().min(1).max(MAX_SUGGESTIONS).default(3),
    mustUse: z.array(objectId).max(20).optional(),
    dietTags: z.array(z.enum(DIET_TAGS)).max(DIET_TAGS.length).default([]),
    maxCookTimeMinutes: z.coerce.number().int().min(5).max(240).optional(),
  })
  .strict();

export const listQuerySchema = z.object({
  saved: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const saveBodySchema = z.object({ isSaved: z.boolean() });

// GET /recipes/search?q=&mode=&dietTags=veg,vegan&limit=
export const searchQuerySchema = z.object({
  q: z.string({ required_error: 'Search text is required' }).trim().min(2, 'Type at least 2 characters').max(200),
  mode: z.enum(['hybrid', 'keyword', 'semantic']).default('hybrid'),
  dietTags: z
    .string()
    .optional()
    .transform((v) => (v ? [...new Set(v.split(',').map((t) => t.trim()).filter(Boolean))] : []))
    .pipe(z.array(z.enum(DIET_TAGS))),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

// What we accept from the AI. Malformed recipes are dropped, not fatal.
const aiIngredient = z.object({
  name: z.string().trim().min(1).max(80),
  quantity: z.coerce.string().trim().max(40).default(''),
});

export const aiRecipeSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).default(''),
  cuisine: z.string().trim().max(40).optional().default(''),
  dietTags: z.array(z.string()).optional().default([]),
  cookTimeMinutes: z.coerce.number().int().min(1).max(600),
  servings: z.coerce.number().int().min(1).max(20),
  ingredientsUsed: z.array(aiIngredient).max(30),
  extraIngredients: z.array(aiIngredient).max(30).default([]),
  steps: z.array(z.string().trim().min(2).max(500)).min(2).max(20),
});
