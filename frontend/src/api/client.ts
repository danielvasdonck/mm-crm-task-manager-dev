const baseURL = import.meta.env.VITE_API_URL ?? '/api/v1';

function getToken() {
  return localStorage.getItem('mm_token');
}

function getApiErrorMessage(body: string): string {
  try {
    const error: unknown = JSON.parse(body);
    if (typeof error === 'object' && error !== null && 'message' in error) {
      const message = error.message;
      if (typeof message === 'string') return message;
      if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
        return message.join(', ');
      }
    }
  } catch {
    return body;
  }
  return body;
}

export type ApiOptions = RequestInit & { skipAuthRedirect?: boolean };

export async function api<T>(path: string, options?: ApiOptions): Promise<T> {
  const { skipAuthRedirect, ...fetchOptions } = options ?? {};
  const token = getToken();
  const res = await fetch(`${baseURL}${path}`, {
    ...fetchOptions,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...fetchOptions.headers,
    },
  });
  if (res.status === 401 && !skipAuthRedirect) {
    localStorage.removeItem('mm_token');
    if (!window.location.pathname.startsWith('/login')) {
      window.location.href = '/login';
    }
    throw new Error('Unauthorized');
  }
  if (!res.ok) throw new Error(getApiErrorMessage(await res.text()));
  return res.json();
}

export async function uploadFile<T>(path: string, file: File): Promise<T> {
  const form = new FormData();
  form.append('file', file);
  const token = getToken();
  const res = await fetch(`${baseURL}${path}`, {
    method: 'POST',
    body: form,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (res.status === 401) {
    localStorage.removeItem('mm_token');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function downloadAttachment(
  attachmentId: string,
  filename: string,
): Promise<void> {
  await downloadBlob(`/attachments/${attachmentId}/download`, filename);
}

export async function downloadBlob(
  path: string,
  filename: string,
): Promise<void> {
  const token = getToken();
  const res = await fetch(`${baseURL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (res.status === 401) {
    localStorage.removeItem('mm_token');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }
  if (!res.ok) throw new Error(await res.text());

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
