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

  demoLogin: (email: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  uploadFiles: async (files: FileList | File[], purpose: 'photos' | 'documents') => {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('files', f));
    return apiFetch<{ files: { name: string; url: string; size: number }[] }>(
      `/api/upload/${purpose}`,
      {
      method: 'POST',
      body: fd,
      }
    );
  },

  downloadDocument: async (url: string, fileName: string) => {
    if (!url.startsWith('/api/private-documents/') && !url.startsWith('/uploads/')) {
      throw new Error('Unsupported document URL.');
    }
    const token = getStoredToken();
    const response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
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

  updateListingStatus: (id: number, status: 'active' | 'hidden') =>
    apiFetch<{ house: BoardingHouse }>(`/api/owner/houses/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteOwnerHouse: (id: number) =>
    apiFetch<{ ok: boolean }>(`/api/owner/houses/${id}`, { method: 'DELETE' }),

  getAdminApplications: () =>
    apiFetch<{ houses: BoardingHouse[]; reports: ProblemReport[] }>('/api/admin/applications'),

  submitAdminDecision: (
    id: number,
    payload: {
      status: string;
      note: string;
      inspectionDate?: string;
      ownerIdentityVerified?: boolean;
      documentsReviewed?: boolean;
    }
  ) =>
    apiFetch<{ house: BoardingHouse }>(`/api/admin/houses/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
