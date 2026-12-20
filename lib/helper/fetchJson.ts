export async function safeFetchJson<T = any>(
  response: Response,
): Promise<T | null> {
  if (!response.ok) return null;

  const contentType = response.headers.get("content-type") || "";
  if (
    contentType &&
    !contentType.includes("application/json") &&
    !contentType.includes("application/javascript") &&
    !contentType.includes("text/json")
  ) {
    return null;
  }

  try {
    const text = await response.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
