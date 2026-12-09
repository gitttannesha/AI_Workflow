import type { LeadStatus } from './types';

/** Same rule as the API: a lead that opted out or is already closed cannot be closed again. */
export const canClose = (status: LeadStatus) => status !== 'closed' && status !== 'unsubscribed';