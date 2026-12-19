# SakuKu

SakuKu adalah aplikasi web pencatat keuangan pribadi.
Catat pemasukan dan pengeluaran, lihat ringkasan bulanan, saldo per dompet,
dan grafik pengeluaran per kategori.

## Cara pakai

Buka `index.html` di browser. Tidak perlu install apa-apa.
Data tersimpan di browser (localStorage), tidak dikirim ke server mana pun.

## Isi project

- `index.html` — tampilan halaman
- `style.css` — warna dan tata letak
- `app.js` — logika aplikasi (simpan data, hitung ringkasan, gambar grafik)

## Fitur versi 1

1. Catat pemasukan dan pengeluaran (jumlah, kategori, dompet, tanggal, catatan)
2. Kategori siap pakai: makan, transport, belanja, tagihan, hiburan, kesehatan, gaji, bonus, usaha
3. Dompet terpisah: tunai, bank, ShopeePay, OVO, GoPay, DANA, e-wallet lain, plus dompet buatan sendiri dengan nama bebas (misalnya BCA, BRI, Mandiri), dengan saldo masing-masing
4. Ringkasan per bulan: total masuk, total keluar, sisa
5. Grafik pengeluaran per kategori
6. Riwayat transaksi, bisa dihapus, bisa ganti bulan
7. Tombol contoh, export Excel (CSV), dan export PDF berupa laporan rapi dengan diagram pengeluaran

## Fitur versi 2

8. Budget per kategori, dengan tanda Aman, Hampir habis (80%), dan Lewat budget
9. Catatan hutang dan piutang: nama orang, jumlah, tanggal bayar, catatan, tandai lunas
10. Target nabung: buat target, tambah tabungan, lihat progres dan kekurangannya
11. Pengingat tagihan rutin: nama, jumlah, tanggal jatuh tempo, tombol sudah bayar yang otomatis mencatat pengeluaran

## Rencana fitur berikutnya

- Foto struk dibaca AI, isi otomatis
- Edit transaksi yang sudah tersimpan

## Cara orang lain pakai

- **Web:** buka link GitHub Pages-nya di browser HP atau komputer. Tidak perlu install.
- **Seperti aplikasi (PWA):** dari browser HP, pilih menu "Tambah ke layar utama" / "Install app". Ikonnya muncul seperti aplikasi dan bisa jalan offline.
- **File tunggal:** kirim `sakuku.html` lewat WhatsApp atau email, penerima buka file itu di browser.
- **Excel / WPS:** pakai `SakuKu.xlsx`. Isi transaksi di sheet Transaksi, dashboard, diagram, budget, hutang piutang, target nabung, dan tagihan rutin hitung sendiri pakai rumus. Tombol "Export Excel (CSV)" di web menghasilkan file CSV mentah untuk diolah lagi.
- Data tiap orang tersimpan di browsernya sendiri, tidak terkumpul ke server.
