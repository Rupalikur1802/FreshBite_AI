import axios from 'axios';

// withCredentials sends the httpOnly auth cookie on every request.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Turn the standard API error shape (docs/API.md §1.2) into a readable message.
export function getErrorMessage(err) {
  return (
    err?.response?.data?.error?.message ||
    (err?.request && !err?.response ? 'Cannot reach the server' : err?.message) ||
    'Something went wrong'
  );
}

// { email: 'Invalid email', ... } from the API's validation `details`.
export function getFieldErrors(err) {
  const details = err?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.map((d) => [d.field, d.message]));
}
