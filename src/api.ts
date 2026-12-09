const API_BASE_URL = (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL ?? "";

export type User = { id: string; email: string; created_at: string };
export type FileRecord = { id: string; name: string; content_type: string; size_bytes: number; status: "pending_scan" | "available" | "rejected"; created_at: string; expires_at?: string };
export type ShareInfo = { name: string; content_type: string; size_bytes: number; expires_at: string };
type UploadTicket = { file_id: string; upload_url: string; upload_method: "POST" | "PUT"; upload_fields?: Record<string, string> };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_BASE_URL}/api/v1${path}`, { ...init, credentials: "include", headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Request failed (${response.status})`);
  return payload as T;
}

export const api = {
  me: () => request<User>("/auth/me"),
  register: (email: string, password: string) => request<User>("/auth/register", { method: "POST", body: JSON.stringify({ email, password }) }),
  login: (email: string, password: string) => request<User>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  logout: () => request<{ status: string }>("/auth/logout", { method: "POST" }),
  files: async () => (await request<{ files: FileRecord[] }>("/files")).files,
  deleteFile: (id: string) => request<{ status: string }>(`/files/${encodeURIComponent(id)}`, { method: "DELETE" }),
  revokeShare: (id: string) => request<{ status: string }>(`/shares/${encodeURIComponent(id)}`, { method: "DELETE" }),
  createShare: (id: string, expiresInHours: number) => request<{ id: string; url: string; expires_at: string }>(`/files/${encodeURIComponent(id)}/shares`, { method: "POST", body: JSON.stringify({ expires_in_hours: expiresInHours }) }),
  share: (token: string) => request<ShareInfo>(`/shares/${encodeURIComponent(token)}`),
  downloadURL: (token: string) => `${API_BASE_URL}/api/v1/shares/${encodeURIComponent(token)}/download`,
  async upload(file: File, expiresInHours: number, onProgress: (value: number) => void) {
    const ticket = await request<UploadTicket>("/uploads", {
      method: "POST",
      body: JSON.stringify({ name: file.name, content_type: file.type || "application/octet-stream", size_bytes: file.size, expires_in_hours: expiresInHours }),
    });
    let response: Response;
    if (ticket.upload_method === "PUT") {
      response = await fetch(`${API_BASE_URL}${ticket.upload_url}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || `Upload failed (${response.status})`);
    } else {
      const form = new FormData();
      for (const [key, value] of Object.entries(ticket.upload_fields ?? {})) form.append(key, value);
      form.append("file", file, file.name);
      response = await fetch(ticket.upload_url, { method: ticket.upload_method, body: form });
      if (!response.ok) throw new Error("Object storage rejected the upload. Check the storage CORS policy and try again.");
    }
    onProgress(85);
    await request(`/uploads/${encodeURIComponent(ticket.file_id)}/complete`, { method: "POST" });
    onProgress(100);
    return ticket.file_id;
  },
};
