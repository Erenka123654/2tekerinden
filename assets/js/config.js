// Eski GitHub Pages adresini tek adrese yönlendirir.
if (window.location.hostname.endsWith('.github.io')) {
  window.location.replace('https://2tekerinden.erenkaraca2005.workers.dev/' + window.location.search);
}
// Ödeme ve moderasyon API'si site ile aynı adreste.
window.PAYMENT_API = window.location.origin;
