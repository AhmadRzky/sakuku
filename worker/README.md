# SakuKu API (server perantara foto struk)

Server kecil di Cloudflare Workers. Tugasnya satu: terima foto struk dari
aplikasi SakuKu, tanya ke AI Gemini pakai kunci yang disimpan aman di server,
kembalikan hasilnya. Pengguna SakuKu tidak perlu kunci API sendiri.

## Cara pasang (sekali saja)

1. Daftar akun gratis di https://dash.cloudflare.com/sign-up
2. Ambil kunci API Gemini gratis di https://aistudio.google.com/apikey
3. Di komputer yang ada Node.js, dari folder ini:

   ```
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put GEMINI_API_KEY
   ```

   Perintah terakhir akan minta kunci API ditempel. Kunci itu tersimpan
   sebagai secret di Cloudflare, tidak masuk kode dan tidak kelihatan publik.

4. Hasil deploy memberi alamat seperti
   `https://sakuku-api.<nama-akun>.workers.dev`.
   Alamat itu dipasang ke aplikasi SakuKu sebagai `STRUK_API_URL` di `app.js`.

## Batas aman

- Maksimal 20 struk per orang per hari (per alamat IP).
- Foto maksimal 4 MB.
- Hanya aplikasi SakuKu (ahmadrzky.github.io) yang boleh memanggil server ini.
