// Testler için iki adımlı ödeme: önce sözleşme metinleri alınır, sonra aynı metin onaylanarak ödeme başlatılır.
// send(gövde) bir /api/checkout isteği atar. İlk adım başarısızsa o yanıt döner.
export async function approveAndPay(send, body) {
  const review = await send(body);
  if (review.status !== 200) return review;
  const { textId } = await review.json();
  return send({ ...body, approve: { preInfo: true, contract: true, textId } });
}
