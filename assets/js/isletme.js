// İşletme künyesi. Yasal sayfalar, ön bilgilendirme ve sözleşme bu tek yerden beslenir.
// Boş alanlar sitede "hazırlanıyor" diye görünür; zorunlu alanlar dolunca yasal sayfalardaki not kendiliğinden kalkar. Zorunlu alanlar dolmadan gerçek ödeme (PAYTR_TEST_MODE = "0") açılmaz.
export const ISLETME = {
  unvan: '', // Ticaret unvanı; şahıs işletmesinde ad soyad + işletme adı
  adres: '', // Açık merkez adresi
  telefon: '',
  eposta: '',
  kep: '', // Kayıtlı elektronik posta adresi
  vergiDairesi: '',
  vergiNo: '',
  mersis: '', // Tacirler için (16 hane)
  meslekOdasi: '', // Kayıtlı olunan oda
  iadeKargo: '', // Cayma hâlinde kullanılacak anlaşmalı kargo firması
  aktarimGuvencesi: '' // Yurt dışı aktarımı için KVKK m. 9 güvencesi, ör. "standart sözleşme (KVKK bildirimi: 01.02.2027)"
};

const ZORUNLU = ['unvan', 'adres', 'telefon', 'eposta', 'kep', 'vergiDairesi', 'vergiNo', 'meslekOdasi'];

export const eksikBilgiler = () => ZORUNLU.filter((key) => !ISLETME[key]);
export const bilgi = (key) => ISLETME[key] || 'hazırlanıyor';
