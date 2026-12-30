// Ön bilgilendirme formu ve mesafeli satış sözleşmesi metinleri (tarayıcı ve Worker ortak).
// Dayanak: 6502 sayılı Kanun m. 48 ve Mesafeli Sözleşmeler Yönetmeliği. Metin değişirse SURUM da değişmeli.
import { ISLETME, bilgi } from './isletme.js';

export const SURUM = '2026-12-24';
export const SITE = 'https://2tekerinden.erenkaraca2005.workers.dev';

const tl = (n) => `${Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
const gun = (iso) => iso.split('-').reverse().join('.');

function saticiBilgisi() {
  if (!ISLETME.unvan) return ['Satıcı bilgileri hazırlanıyor. Tamamlanana kadar yalnızca test siparişi alınır, para çekilmez.', `Şikâyet ve talepler: ${SITE}/iletisim`];
  return [
    `Unvan: ${bilgi('unvan')}`,
    `Adres: ${bilgi('adres')}`,
    `Telefon: ${bilgi('telefon')}`,
    `E-posta: ${bilgi('eposta')}`,
    `KEP: ${bilgi('kep')}`,
    `Vergi dairesi ve no: ${bilgi('vergiDairesi')} / ${bilgi('vergiNo')}`,
    ...(ISLETME.mersis ? [`MERSİS no: ${ISLETME.mersis}`] : []),
    `Şikâyet ve talepler: ${SITE}/iletisim`
  ];
}

function urunBilgisi(s) {
  return [
    `Ürün / hizmet: ${s.name}`,
    ...(s.serial ? [`Kadro seri numarası: ${s.serial}`] : []),
    ...(s.kind === 'rent' ? [`Kiralama dönemi: ${gun(s.start)} – ${gun(s.end)} (${s.days} gün)`, `Günlük bedel (vergiler dahil): ${tl(s.price)}`] : []),
    `Toplam bedel (vergiler dahil): ${tl(s.total)}`,
    'Ödeme: PayTR güvenli ödeme ekranında banka/kredi kartı ile. Taksit seçilirse bankanın uygulayacağı vade farkı ödeme ekranında gösterilir.'
  ];
}

const TESLIMAT = {
  sale: ['Teslimat kargo ile alıcının bildirdiği adrese yapılır. Teslimat masrafı satıcıya aittir.', 'Ürün, siparişten itibaren en geç 30 gün içinde teslim edilir. Teslimata kadar oluşan kayıp ve hasardan satıcı sorumludur.'],
  rent: ['Bisiklet, kiralama başlangıç gününde ilanda belirtilen şehirde kararlaştırılan noktada teslim edilir ve bitiş gününde aynı yerde iade alınır.'],
  service: ['Hizmet, siparişten sonra alıcı ile kararlaştırılan randevu gününde ve ilanda belirtilen şehirde verilir.']
};

const CAYMA = {
  sale: [
    'Alıcı, ürünü teslim aldığı günden itibaren 14 gün içinde hiçbir gerekçe göstermeden ve cezai şart ödemeden sözleşmeden cayabilir. Teslimattan önce de cayabilir.',
    'Cayma bildiriminden sonra 14 gün içinde ürün geri gönderilir. Anlaşmalı iade kargosu ile gönderimde iade masrafı alıcıdan alınmaz.',
    'Ürünün olağan incelenmesi ve denenmesinden doğan değişikliklerden alıcı sorumlu değildir.'
  ],
  rent: [
    'Alıcı, kiralama başlangıç gününden önce gerekçe göstermeden ve ücretsiz olarak iptal edebilir; ödediği bedelin tamamı iade edilir.',
    'Kiralama belirli bir tarihte ifa edildiği için, başlangıç gününden itibaren cayma hakkı kullanılamaz (Yönetmelik m. 15). Ayıplı hizmetten doğan haklar saklıdır.'
  ],
  service: [
    'Alıcı, sözleşmenin kurulduğu günden itibaren 14 gün içinde hiçbir gerekçe göstermeden ve cezai şart ödemeden cayabilir.',
    'Alıcı randevuyu bu süre dolmadan önceki bir güne alıp hizmetin başlamasını onaylarsa, ifasına başlanan hizmette cayma hakkı kullanılamaz (Yönetmelik m. 15). Ayıplı hizmetten doğan haklar saklıdır.'
  ]
};

function caymaBilgisi(kind) {
  return [
    ...CAYMA[kind],
    `Bildirim yolları: ${SITE}/iletisim adresindeki form${ISLETME.eposta && ISLETME.adres ? `, ${ISLETME.eposta} e-posta adresi veya yukarıdaki açık adres` : ''}. Örnek cayma formu ${SITE}/iade sayfasındadır.`,
    ...(kind === 'sale' ? [`Anlaşmalı iade kargosu: ${bilgi('iadeKargo')}. Bu firmanın alıcının bulunduğu yerde şubesi yoksa ürün, ek masraf istenmeden alıcıdan alınır.`] : []),
    'Bedel, en geç 14 gün içinde ve ödemede kullanılan araca uygun şekilde tek seferde iade edilir.'
  ];
}

const UYUSMAZLIK = [
  'Alıcı, şikâyet ve itirazlarını önce satıcıya iletebilir.',
  'Uyuşmazlıkta alıcı, her yıl ilan edilen parasal sınırlara göre yerleşim yerindeki veya işlemin yapıldığı yerdeki tüketici hakem heyetine ya da tüketici mahkemesine başvurabilir.',
  'Tüketici mahkemesinde dava açmadan önce arabulucuya başvurulması zorunludur (6502 sayılı Kanun m. 73/A).'
];

const bolum = (baslik, satirlar) => [baslik, ...satirlar.map((x) => `- ${x}`), ''].join('\n');

// s: { kind: 'sale'|'rent'|'service', name, serial, price, total, days, start, end, date, buyer? }
export function onBilgilendirme(s) {
  return [
    'ÖN BİLGİLENDİRME FORMU', '',
    bolum('1. Satıcı / sağlayıcı', saticiBilgisi()),
    bolum('2. Ürün, bedel ve ödeme', urunBilgisi(s)),
    bolum('3. Teslimat ve ifa', TESLIMAT[s.kind]),
    bolum('4. Cayma hakkı ve iade', caymaBilgisi(s.kind)),
    bolum('5. Şikâyet ve uyuşmazlık', UYUSMAZLIK),
    `Metin sürümü: ${SURUM}`
  ].join('\n');
}

export function mesafeliSozlesme(s) {
  const b = s.buyer;
  return [
    'MESAFELİ SATIŞ VE HİZMET SÖZLEŞMESİ', '',
    bolum('1. Satıcı / sağlayıcı', saticiBilgisi()),
    bolum('2. Alıcı', b
      ? [`Ad soyad: ${b.name} ${b.surname}`, `Adres: ${b.address} / ${b.city}`, `Telefon: ${b.gsmNumber}`, `E-posta: ${b.email}`]
      : ['Ad soyad, adres, telefon ve e-posta sipariş sırasında girilir.']),
    bolum('3. Konu', [
      'Bu sözleşme, alıcının internet sitesi üzerinden elektronik ortamda sipariş verdiği ve nitelikleri ile bedeli aşağıda yazılı ürün veya hizmete ilişkin tarafların hak ve yükümlülüklerini düzenler.',
      '6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği uygulanır.'
    ]),
    bolum('4. Ürün, bedel ve ödeme', urunBilgisi(s)),
    bolum('5. Teslimat ve ifa', TESLIMAT[s.kind]),
    bolum('6. Cayma hakkı ve iade', caymaBilgisi(s.kind)),
    bolum('7. Ayıplı mal ve hizmet', [
      'Ürün veya hizmet ilana uygun değilse alıcı, Kanunun tanıdığı seçimlik hakları kullanabilir: malda bedel iadesi, indirim, ücretsiz onarım veya değişim; hizmette yeniden görülme, ücretsiz onarım, indirim veya dönme.',
      'Bu hakların kullanılmasından doğan masraflar satıcıya aittir.',
      ...(s.kind === 'rent' ? ['Alıcı, bisikleti özenle ve trafik kurallarına uygun kullanır. Olağan yıpranma dışında kusuruyla verdiği gerçek zarardan sorumludur.'] : [])
    ]),
    bolum('8. Uyuşmazlık', UYUSMAZLIK),
    bolum('9. Yürürlük', [
      'Alıcı, ön bilgilendirme formunu siparişten önce okuduğunu ve sipariş onayının ödeme yükümlülüğü doğurduğunu kabul eder.',
      'Sözleşme, alıcının elektronik ortamda onay vermesiyle kurulur.',
      ...(s.date ? [`Tarih: ${gun(s.date)}`] : [])
    ]),
    `Metin sürümü: ${SURUM}`
  ].join('\n');
}
