import type {
  Api,
  AuthResult,
  Campaign,
  FollowUp,
  ImportResult,
  Lead,
  LeadDetail,
  Stats,
} from './types';

// Real API client for the Node service (built in Phase 3).
// Endpoint paths below are the contract the Node API should implement.

const BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const TOKEN_KEY = 'leadflow-token';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = typeof window === 'undefined' ? null : window.localStorage.getItem(TOKEN_KEY);
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new Error('Cannot reach the server. Check that the API is running.');
  }

  if (res.status === 404) return null as T;
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${res.status}).`);
  }
  return (await res.json()) as T;
}

const json = (data: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(data) });

export const httpApi: Api = {
  login: (email, password) => request<AuthResult>('/auth/login', json({ email, password })),
  register: (name, email, password) =>
    request<AuthResult>('/auth/register', json({ name, email, password })),
  listLeads: ({ status, q }) => {
    const params = new URLSearchParams();
    if (status && status !== 'all') params.set('status', status);
    if (q) params.set('q', q);
    return request<Lead[]>(`/leads?${params.toString()}`);
  },
  getLead: (id) => request<LeadDetail | null>(`/leads/${encodeURIComponent(id)}`),
  saveDraft: (id, data) =>
    request<FollowUp>(`/followups/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  approveDraft: (id) =>
    request<LeadDetail>(`/followups/${encodeURIComponent(id)}/approve`, { method: 'POST' }),
  regenerateDraft: (id) =>
    request<FollowUp>(`/followups/${encodeURIComponent(id)}/regenerate`, { method: 'POST' }),
  importLeads: (rows) => request<ImportResult>('/leads/import', json({ rows })),
  getCampaign: () => request<Campaign>('/campaign'),
  updateCampaign: (data) =>
    request<Campaign>('/campaign', { method: 'PUT', body: JSON.stringify(data) }),
  getStats: () => request<Stats>('/stats'),
};
