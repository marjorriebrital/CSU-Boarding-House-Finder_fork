import type {
  AuthUser,
  BoardingHouse,
  CommentItem,
  DemoAccount,
  ProblemReport,
} from './types';

const TOKEN_KEY = 'csu_bh_auth_token';

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token: string) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getHouses: () => apiFetch<{ houses: BoardingHouse[] }>('/api/houses'),

  getHouseDetail: (id: number) =>
    apiFetch<{ house: BoardingHouse; comments: CommentItem[]; logs: unknown[] }>(`/api/houses/${id}`),

  postComment: (
    houseId: number,
    payload: { studentName: string; studentProgram: string; tag: string; comment: string }
  ) =>
    apiFetch<{ comment: CommentItem }>(`/api/houses/${houseId}/comments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reportProblem: (
    houseId: number,
    payload: { reason: string; details: string; reporterName: string }
  ) =>
    apiFetch<{ ok: boolean }>(`/api/houses/${houseId}/report`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    role?: 'owner' | 'student';
  }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => apiFetch<{ user: AuthUser }>('/api/auth/me'),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getDemoAccounts: () => apiFetch<{ accounts: DemoAccount[] }>('/api/auth/demo-accounts'),

  uploadFiles: async (files: FileList | File[]) => {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('files', f));
    return apiFetch<{ files: { name: string; url: string; size: number }[] }>('/api/upload', {
      method: 'POST',
      body: fd,
    });
  },

  getOwnerHouses: () => apiFetch<{ houses: BoardingHouse[] }>('/api/owner/houses'),

  createOwnerHouse: (payload: Partial<BoardingHouse>) =>
    apiFetch<{ house: BoardingHouse }>('/api/owner/houses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOwnerHouse: (
    id: number,
    payload: Partial<BoardingHouse> & { resubmitAccreditation?: boolean }
  ) =>
    apiFetch<{ house: BoardingHouse }>(`/api/owner/houses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getAdminApplications: () =>
    apiFetch<{ houses: BoardingHouse[]; reports: ProblemReport[] }>('/api/admin/applications'),

  submitAdminDecision: (
    id: number,
    payload: { status: string; note: string; inspectionDate?: string }
  ) =>
    apiFetch<{ house: BoardingHouse }>(`/api/admin/houses/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
