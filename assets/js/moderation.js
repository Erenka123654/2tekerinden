// Moderatör kayıtlarını ödeme sunucusundan okuyup vitrine uygular.
(async () => {
  if (!window.PAYMENT_API) return;
  try {
    const response = await fetch(`${window.PAYMENT_API}/api/moderation`);
    if (!response.ok) return;
    const data = await response.json();
    data.stolenSerials.forEach((serial) => state.stolenSerials.add(serial));
    state.listings.forEach((item) => {
      const change = data.listings[item.id];
      if (change) {
        for (const key of ['status', 'weightKg', 'expertise', 'marketComp']) {
          if (change[key] !== undefined) item[key] = change[key];
        }
      }
      if (item.serial && state.stolenSerials.has(item.serial)) item.status = 'suspended';
    });
    const approved = await fetch(`${window.PAYMENT_API}/api/ilan/onayli`).then((r) => (r.ok ? r.json() : { listings: [] }));
    approved.listings.forEach((x) => {
      if (state.listings.some((l) => l.id === x.id)) return;
      state.listings.unshift({ ...x, founder: false, weightKg: x.weightKg ?? null, marketComp: 'Moderatör onaylı ilan', status: x.serial && state.stolenSerials.has(x.serial) ? 'suspended' : 'active', bookings: [] });
    });
    renderAll();
  } catch (error) {
    console.warn('Moderasyon verisi alınamadı:', error.message);
  }
})();
