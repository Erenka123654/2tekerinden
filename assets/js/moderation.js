// Moderatör kayıtlarını ve onaylı ilanları sunucudan okuyup vitrine uygular.
// Sunucu ilanları en yeniden başlayarak parça parça verir. Hepsi ilk parçaya sığmazsa süzgeç, arama ve "Sonraki" yeni parça ister.
window.vitrin = (() => {
  const cursors = new Map(); // süzgeç -> sıradaki parça (null: bitti)
  let loading = null;
  const filterOf = () => {
    const params = new URLSearchParams();
    if (['sale', 'rent', 'service', 'part'].includes(state.activeTab)) params.set('tur', state.activeTab);
    if (state.city) params.set('sehir', state.city);
    if (state.search.trim()) params.set('ara', state.search.trim());
    return params;
  };

  function add(items) {
    const known = new Set(state.listings.map((l) => l.id));
    items.filter((x) => !known.has(x.id)).forEach((x) => {
      state.listings.push({ ...x, founder: false, weightKg: x.weightKg ?? null, marketComp: 'Moderatör onaylı ilan', status: x.serial && state.stolenSerials.has(x.serial) ? 'suspended' : 'active', bookings: [] });
    });
    // En yeni ilan önce; örnek ilanların sırası yoktur, sonda kalır.
    state.listings.sort((a, b) => (b.sira || 0) - (a.sira || 0));
  }

  async function fetchPart(params) {
    const key = params.toString();
    const query = new URLSearchParams(params);
    if (cursors.get(key)) query.set('once', cursors.get(key));
    const response = await fetch(`${window.PAYMENT_API}/api/ilan/onayli?${query}`);
    if (!response.ok) throw new Error('İlanlar alınamadı');
    const data = await response.json();
    add(data.listings);
    cursors.set(key, data.sonraki);
  }

  const complete = () => !cursors.has('') || cursors.get('') === null; // tüm ilanlar tarayıcıda (ya da ilk yükleme sürüyor)
  return {
    start: () => fetchPart(new URLSearchParams()),
    // Bu süzgeç için sunucuda daha ilan olabilir mi?
    hasMore: () => !complete() && cursors.get(filterOf().toString()) !== null,
    // Süzgeç ilk kez kullanılıyorsa ilk parçayı ister.
    needsFirst: () => !complete() && !cursors.has(filterOf().toString()),
    async more() {
      if (loading) await loading;
      if (!this.hasMore()) return;
      loading = fetchPart(filterOf());
      try { await loading; } finally { loading = null; }
    },
    async findSerial(serial) {
      if (!complete()) await fetchPart(new URLSearchParams({ ara: serial }));
    }
  };
})();

(async () => {
  if (!window.PAYMENT_API) return;
  try {
    const response = await fetch(`${window.PAYMENT_API}/api/moderation`);
    if (!response.ok) return;
    const data = await response.json();
    state.testPayments = data.testMode !== false;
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
    await window.vitrin.start().catch((error) => console.warn(error.message));
    renderAll();
  } catch (error) {
    console.warn('Moderasyon verisi alınamadı:', error.message);
  }
})();
