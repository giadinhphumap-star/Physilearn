let authTokenMemory: string | null = null;

export function setAuthToken(token: string | null) {
  authTokenMemory = token;
}

export function getAuthToken(): string | null {
  return authTokenMemory;
}

export async function apiFetch<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (authTokenMemory) {
    headers.set('Authorization', `Bearer ${authTokenMemory}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Lỗi yêu cầu (${res.status})`);
  }
  return data as T;
}

export function uploadWithProgress<T = any>(
  url: string,
  method: 'POST' | 'PUT',
  formData: FormData,
  onProgress?: (percent: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.withCredentials = true;
    if (authTokenMemory) {
      xhr.setRequestHeader('Authorization', `Bearer ${authTokenMemory}`);
    }
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as T);
        } else {
          reject(new Error(parsed.error || `Tải lên thất bại (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Lỗi phản hồi máy chủ (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Lỗi kết nối mạng khi tải tệp lên.'));
    xhr.send(formData);
  });
}
