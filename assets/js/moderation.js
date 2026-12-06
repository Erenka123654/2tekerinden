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
    renderAll();
  } catch (error) {
    console.warn('Moderasyon verisi alınamadı:', error.message);
  }
})();
