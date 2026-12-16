export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

export async function handleResponse<T>(
  res: Response,
  defaultError: string,
): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      throw new Error(json.error || defaultError);
    } catch {
      throw new Error(text || `${defaultError} (${res.status})`);
    }
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
