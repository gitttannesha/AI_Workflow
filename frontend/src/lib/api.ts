import { httpApi } from './http-api';
import { mockApi } from './mock-api';
import type { Api } from './types';

// Mock data is the default so the app works with no backend.
// Set NEXT_PUBLIC_USE_MOCK=false to use the real Node API.
export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== 'false';
export const api: Api = USE_MOCK ? mockApi : httpApi;
