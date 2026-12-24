// English is the text in index.html. Indonesian replaces it by the data-t key; messages written by app.js are in both.
const PAGE_ID = {
  skip: "Langsung ke pengecekan",
  title: "Pastikan kode QRIS membayar toko yang benar.",
  lead: "Stiker bisa menutupi kode asli. QRIS Guard membaca kodenya, lalu mencocokkannya dengan toko yang ingin dibayar agen kamu.",
  start: "Cek kode QRIS",
  tryTitle: "Cek kode QRIS",
  tryLead: "Pilih contoh atau pakai fotomu sendiri. Halaman ini membayar pengecekan dengan uang uji coba, jadi gratis untukmu.",
  matching: "Kode asli", matchingNote: "Milik toko itu sendiri",
  swapped: "Stiker palsu", swappedNote: "Uangnya ke toko lain",
  edited: "Nominal diubah", editedNote: "Harganya diganti",
  cut: "Terpotong", cutNote: "Sebagian kode hilang",
  codeTitle: "Kode QRIS",
  upload: "Unggah foto", camera: "Ambil foto",
  raw: "Teks di dalam kode",
  expectTitle: "Toko yang ingin dibayar",
  shop: "Nama toko", nmid: "ID merchant (NMID)", amount: "Nominal",
  answerTitle: "Hasilnya",
  safeTitle: "Aman untuk dicoba",
  safePhoto: "Fotomu tidak diunggah", safePhotoText: "Foto dibaca di browsermu. Server hanya menerima teks kode dan isianmu, dan tidak menyimpannya.",
  safeWallet: "Tanpa wallet, tanpa akun", safeWalletText: "Halaman ini tidak pernah meminta wallet, kata sandi, atau kunci rahasia. Kalau ada halaman mirip yang memintanya, tinggalkan.",
  safeCent: "Paling banyak satu sen", safeCentText: "Pembayar uji coba hanya menandatangani satu jenis pembayaran: USDC uji coba, ke layanan ini, maksimal $0,01.",
  safeCharge: "Tanpa jawaban, tanpa biaya", safeChargeText: "Kalau kode tidak terbaca, pembayarannya tidak pernah diproses.",
  apiTitle: "Untuk agen kamu",
  apiSend: "Kirim <code>POST /check</code>. Tanpa pembayaran, server menjawab 402 beserta harganya, lalu klien x402 mengurus sisanya. Tanpa akun dan tanpa API key.",
  apiExpect: "Ambil data toko dari tagihan atau pembayaran sebelumnya, jangan dari kode itu sendiri.",
  apiAnswer: "Jawabannya <code>ok</code>, <code>caution</code>, atau <code>do_not_pay</code>, lengkap dengan alasannya.",
  copy: "Salin",
  limitsTitle: "Yang tidak bisa dipastikan",
  limitsText: "Hasil aman berarti kodenya utuh dan cocok dengan data yang kamu isi. Itu bukan bukti bahwa tokonya jujur, dan kode ini tidak dicek ke daftar merchant nasional.",
  footSamples: "Semua toko dan cetakan QRIS di halaman ini hanya contoh. QRIS Guard tidak berafiliasi dengan Bank Indonesia, ASPI, atau GPN.",
  footCode: "Kode sumber", footTested: "Diuji dengan Wasit",
};

const MESSAGES = {
  en: {
    privacy: "Your photo stays on this device. Only the code's text is sent.",
    testMoney: "Paid with test money on Stellar testnet. You need no wallet.",
    off: "Buying from this page is off on this server. Use the agent in the repository.",
    buy: "Check for $0.01", buying: "Paying and checking",
    empty: "Press the button to compare these three things.",
    needCode: "Add a code first: pick an example, upload a photo or paste the text.",
    paying: "Paying one cent on Stellar. This takes about 5 to 10 seconds.",
    read: "Code read. Now fill in who you mean to pay.", unread: "No QR code found. Try a closer, sharper photo.",
    ok: "Ok to pay", caution: "Be careful", do_not_pay: "Do not pay",
    okNote: "The code matches the shop you meant to pay.", cautionNote: "Check these points before you pay.", do_not_payNote: "This is not the payment you meant to make.",
    pays: "This code pays", nmid: "Merchant ID", amount: "Amount",
    expected: "You expected", skipped: "Not compared: you left this empty", missing: "Missing", noAmount: "Not in the code",
    receipt: "Paid $0.01 in test USDC.", explorer: "See the payment on Stellar",
    refused: "No answer, no charge", unreadable: "This text is not a complete QRIS code, so there was nothing to check.", invalid: "Something in the form is not valid.",
    busy: "Someone else's check is being paid. Try again in a few seconds.", failed: "The payment did not go through. Try again.", offline: "The server did not answer. Try again.",
    copy: "Copy", copied: "Copied",
    findings: {
      "checksum-mismatch": "The code was edited or misread: its checksum does not fit its content.",
      "repeated-tag": "One field appears twice, so two apps can read two different shops or amounts.",
      "not-rupiah": "The code does not ask for rupiah in Indonesia.",
      "unusual-characters": "The shop name has unusual characters, which can imitate another name.",
      "identity-not-compared": "You gave no shop name or merchant ID, so a swapped code would look fine.",
      "dynamic-without-amount": "The code says it is for one payment but has no amount.",
      "static-with-amount": "The code says it is reusable but has a fixed amount.",
      "tip-added": "The code adds a tip on top of the amount.",
    },
  },
  id: {
    privacy: "Fotomu tetap di perangkat ini. Hanya teks kodenya yang dikirim.",
    testMoney: "Dibayar dengan uang uji coba di testnet Stellar. Kamu tidak perlu wallet.",
    off: "Pembelian dari halaman ini sedang mati di server ini. Pakai agen yang ada di repositori.",
    buy: "Cek seharga $0,01", buying: "Membayar dan mengecek",
    empty: "Tekan tombolnya untuk mencocokkan tiga hal ini.",
    needCode: "Isi kodenya dulu: pilih contoh, unggah foto, atau tempel teksnya.",
    paying: "Membayar satu sen di Stellar. Perlu sekitar 5 sampai 10 detik.",
    read: "Kode terbaca. Sekarang isi toko yang ingin dibayar.", unread: "Kode QR tidak ditemukan. Coba foto yang lebih dekat dan tajam.",
    ok: "Aman dibayar", caution: "Hati-hati", do_not_pay: "Jangan bayar",
    okNote: "Kodenya cocok dengan toko yang ingin dibayar.", cautionNote: "Periksa hal ini sebelum membayar.", do_not_payNote: "Ini bukan pembayaran yang kamu maksud.",
    pays: "Kode ini membayar", nmid: "ID merchant", amount: "Nominal",
    expected: "Seharusnya", skipped: "Tidak dicocokkan: isiannya kosong", missing: "Tidak ada", noAmount: "Tidak ada di kode",
    receipt: "Dibayar $0,01 dengan USDC uji coba.", explorer: "Lihat pembayarannya di Stellar",
    refused: "Tanpa jawaban, tanpa biaya", unreadable: "Teks ini bukan kode QRIS yang lengkap, jadi tidak ada yang bisa dicek.", invalid: "Ada isian yang tidak valid.",
    busy: "Pengecekan orang lain sedang dibayar. Coba lagi beberapa detik lagi.", failed: "Pembayarannya gagal. Coba lagi.", offline: "Server tidak menjawab. Coba lagi.",
    copy: "Salin", copied: "Tersalin",
    findings: {
      "checksum-mismatch": "Kode ini diubah atau salah terbaca: checksum-nya tidak cocok dengan isinya.",
      "repeated-tag": "Satu kolom muncul dua kali, jadi dua aplikasi bisa membaca toko atau nominal yang berbeda.",
      "not-rupiah": "Kode ini tidak meminta rupiah di Indonesia.",
      "unusual-characters": "Nama tokonya memakai karakter tidak biasa, yang bisa meniru nama lain.",
      "identity-not-compared": "Nama toko dan ID merchant kosong, jadi kode palsu pun akan terlihat baik.",
      "dynamic-without-amount": "Kode ini untuk satu pembayaran, tapi tidak punya nominal.",
      "static-with-amount": "Kode ini bisa dipakai berulang, tapi nominalnya tetap.",
      "tip-added": "Kode ini menambah tip di atas nominal.",
    },
  },
};

const stored = () => { try { return localStorage.getItem("language"); } catch { return null; } };
const asked = new URLSearchParams(location.search).get("lang");
export let language = [asked, stored(), navigator.language.slice(0, 2)].find((code) => code in MESSAGES) ?? "en";
export const t = (key) => MESSAGES[language][key];

const nodes = [...document.querySelectorAll("[data-t]")];
const english = new Map(nodes.map((node) => [node, node.innerHTML]));

export function setLanguage(code) {
  language = code;
  try { localStorage.setItem("language", code); } catch { /* private windows may refuse storage */ }
  document.documentElement.lang = code;
  for (const node of nodes) node.innerHTML = code === "id" ? PAGE_ID[node.dataset.t] : english.get(node);
  for (const button of document.querySelectorAll("[data-lang]")) button.setAttribute("aria-pressed", String(button.dataset.lang === code));
}
