import { env } from '../../shared/config/env.js';

// Atlas index definitions from docs/DATABASE.md §3.5. Used by scripts/setupSearchIndexes.js.

export const TEXT_INDEX = 'recipes_text';
export const VECTOR_INDEX = 'recipes_vector';

export const SEARCH_INDEXES = [
  {
    name: TEXT_INDEX,
    type: 'search', // BM25 (Atlas Search)
    definition: {
      mappings: {
        dynamic: false,
        fields: {
          title: { type: 'string', analyzer: 'lucene.english' },
          searchText: { type: 'string', analyzer: 'lucene.english' },
          userId: { type: 'objectId' },
          isPublic: { type: 'boolean' },
          dietTags: { type: 'token' },
        },
      },
    },
  },
  {
    name: VECTOR_INDEX,
    type: 'vectorSearch', // cosine similarity (Atlas Vector Search)
    definition: {
      fields: [
        { type: 'vector', path: 'embedding', numDimensions: env.EMBED_DIMENSIONS, similarity: 'cosine' },
        { type: 'filter', path: 'userId' },
        { type: 'filter', path: 'isPublic' },
        { type: 'filter', path: 'dietTags' },
      ],
    },
  },
];
