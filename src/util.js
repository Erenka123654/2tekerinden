// Gövde boyutu sınırlı JSON okuma (kötü niyetli büyük istekleri keser).
export async function readJson(request, maxBytes = 8192) {
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > maxBytes) throw new Error('too-large');
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw new Error('too-large');
  return JSON.parse(text);
}
