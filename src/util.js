export function validDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(text))) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

// Bugünün tarihi, Türkiye saatiyle (YYYY-AA-GG).
export const today = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

// Gövde boyutu sınırlı JSON okuma (kötü niyetli büyük istekleri keser).
export async function readJson(request, maxBytes = 8192) {
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > maxBytes) throw new Error('too-large');
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw new Error('too-large');
  return JSON.parse(text);
}
