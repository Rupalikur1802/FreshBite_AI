export const CATEGORIES = [
  { value: 'vegetables', label: 'Vegetables' },
  { value: 'fruits', label: 'Fruits' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'meat_seafood', label: 'Meat & Seafood' },
  { value: 'grains_bakery', label: 'Grains & Bakery' },
  { value: 'beverages', label: 'Beverages' },
  { value: 'snacks', label: 'Snacks' },
  { value: 'spices_condiments', label: 'Spices & Condiments' },
  { value: 'frozen', label: 'Frozen' },
  { value: 'other', label: 'Other' },
];
export const CATEGORY_VALUES = CATEGORIES.map((c) => c.value);

export const UNITS = ['pcs', 'kg', 'g', 'L', 'ml', 'dozen', 'pack'];

export const STATUSES = ['active', 'used', 'discarded'];

export const EXPIRY_STATUSES = ['fresh', 'expiring_soon', 'expired'];

export const SORT_FIELDS = ['expiryDate', 'name', 'createdAt'];
