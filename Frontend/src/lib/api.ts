import axios from 'axios';

/**
 * Every call to the NestJS API goes through this client.
 * In development Vite forwards /api/* to http://localhost:3000 (see vite.config.ts).
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  timeout: 15_000,
});
