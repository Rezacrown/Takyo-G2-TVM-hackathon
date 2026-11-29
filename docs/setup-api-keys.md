# Panduan Lengkap Setup API Key & Deploy Coolify (Takyo)

Semua layanan yang dipakai **Takyo** di hackathon ini **100% GRATIS (Rp 0)**, **tanpa kartu kredit**, dan **tanpa setor uang asli**. Kamu cukup siapkan 2 akun di bawah (~5 menit total), lalu tempel key-nya ke `.env` (lokal) atau **Environment Variables** di Coolify.

---

## 1. Ambil Groq API Key (Gratis — untuk Voice Whisper + AI Tool Calling + Sentimen)

Satu key Groq ini dipakai sekaligus untuk 3 hal:
- Mengubah suara kacamata/mic jadi teks (`whisper-large-v3-turbo`)
- AI *Tool Calling* penebak koin, aksi & nominal (`qwen/qwen3.8-27b`, bisa diganti lewat `GROQ_LLM_MODEL`)
- Ringkasan skor sentimen & 1 baris *Driver* narasi (di-cache 5 menit biar super hemat kuota)

### Langkah-langkah:
1. Buka **[https://console.groq.com](https://console.groq.com)**
2. Klik **Sign In / Sign Up** — login pakai akun **Google** atau **GitHub** (gratis, tidak perlu kartu kredit).
3. Di menu sebelah kiri, klik **API Keys** (atau langsung ke `https://console.groq.com/keys`).
4. Klik tombol **Create API Key**.
5. Isi nama key, misalnya `takyo-g2-hackathon`, lalu klik **Submit**.
6. **Salin API Key** yang muncul (diawali `gsk_...`) dan simpan sementara — key hanya ditampilkan 1 kali.

Nilai yang kamu dapat:
```env
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

---

## 2. Ambil OKX Demo Trading API Key (Gratis — Tanpa KYC, Uang Virtual)

Kita memakai **OKX V5 Demo Trading** (resmi terdaftar di Track 03). Akun Demo terpisah 100% dari dana asli, langsung dapat saldo simulasi virtual (USDT, BTC, ETH, dll.), dan **tidak punya fitur withdraw**.

### Langkah-langkah:
1. Buka **[https://www.okx.com](https://www.okx.com)** lalu **Sign Up / Log In** (daftar pakai email + password; **Demo Trading tidak memerlukan KYC / verifikasi KTP**).
2. Setelah login, arahkan kursor ke menu atas **Trade** → klik **Demo Trading** (tampilan akan masuk mode simulasi dengan banner *Demo Trading*).
   - **WAJIB:** Buka **Settings → Account Mode** di dalam Demo Trading lalu pilih **Single-currency margin** (Futures) agar kontrak Perpetual Swap (`USDT-SWAP`) dan fitur **Add `+$500` Margin** dapat dieksekusi (mode *Simple/Spot-only* akan mengembalikan error OKX `51010`).
3. Saat **masih berada di dalam mode Demo Trading**, klik ikon **Profil (pojok kanan atas)** → pilih **API** (pastikan judul halamannya **Demo Trading API**, **BUKAN** Live API!).
4. Klik tombol **Create V5 Demo Trading API Key** (atau **Create API Key**).
5. Isi form berikut:
   - **API Name:** `takyo-g2-demo`
   - **Purpose:** pilih `API trading`
   - **Passphrase:** buat kata sandi bebas untuk API ini (misal `TakyoDemo2026!`) — **catat baik-baik, ini wajib dimasukkan ke `.env`!**
   - **IP address (opsional):** **BIARKAN KOSONG** supaya tidak kena blokir saat IP Coolify / laptop berubah (atau masukkan IP server Coolify kamu jika ingin whitelist).
   - **Permissions:** centang **`Read`** dan **`Trade`** *(jangan pernah centang Withdraw — di mode Demo memang tidak ada withdraw)*.
6. Selesaikan verifikasi email/authenticator jika diminta, lalu klik **Confirm**.
7. **Salin 3 nilai berikut:**
   - **API Key**
   - **Secret Key** *(hanya tampil 1 kali!)*
   - **Passphrase** *(yang baru kamu buat di langkah 5)*

Nilai yang kamu dapat:
```env
OKX_DEMO_API_KEY=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
OKX_DEMO_SECRET_KEY=XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
OKX_DEMO_PASSPHRASE=TakyoDemo2026!
```

### Opsional (Kalau Saldo Demo Habis / Ingin Set Mode Isolated):
- Di halaman web **OKX Demo Trading**, klik **Assets → Reset / Top-up Demo Assets** kapan saja untuk isi ulang saldo virtual.
- Mode margin default kita atur otomatis di kode untuk **Isolated Margin (`isolated`)** supaya aksi **Add Margin (`+$500`)** langsung berjalan mulus pada posisi terbuka!

---

## 3. Daftar Lengkap Environment Variables (Lokal `.env` & Coolify)

Jangan pernah commit file `.env` ke GitHub (sudah otomatis diabaikan oleh `.gitignore`).

```env
# Port server (Coolify biasanya otomatis inject atau pakai 3000)
PORT=3000

# 1. Groq (Voice STT Whisper + LLM Tool Calling + Sentiment Summary)
GROQ_API_KEY=gsk_...
# Opsional override model LLM (default: qwen/qwen3.8-27b)
# GROQ_LLM_MODEL=qwen/qwen3.8-27b

# 2. OKX V5 Demo Trading (Live Demo Orders, Positions, Margin, History)
OKX_DEMO_API_KEY=...
OKX_DEMO_SECRET_KEY=...
OKX_DEMO_PASSPHRASE=...

# 3. Pengaman Tambahan (Opsional — sudah ada nilai default aman)
TAKYO_MAX_ORDER_USD=1000
TAKYO_CORS_ORIGIN=*
```

---

## 4. Checklist Deploy ke Self-Hosted Coolify (1 Service Saja!)

Setelah kode & `Dockerfile` siap di repo `Rezacrown/G2-TVM-hackathon`:
1. Di dashboard **Coolify**, klik **+ New Resource → Public/Private Git Repository** dan pilih repo `Rezacrown/G2-TVM-hackathon` branch `main`.
2. **Build Pack:** pilih **`Dockerfile`** (Coolify otomatis membaca `Dockerfile` di root repo).
3. **Ports Exposes:** `3000` (health check otomatis tersedia di `GET /health`).
4. **Domains:** masukkan domain HTTPS kamu, misalnya `https://takyo.rezacrown.fun`.
5. **Environment Variables:** tempel 4 variabel utama (`GROQ_API_KEY`, `OKX_DEMO_API_KEY`, `OKX_DEMO_SECRET_KEY`, `OKX_DEMO_PASSPHRASE`).
6. Klik **Deploy** → verifikasi buka `https://takyo.rezacrown.fun/health` (harus merespons `{"ok":true,...}`) dan buka `https://takyo.rezacrown.fun` untuk langsung melihat dashboard **Takyo**!
7. Domain `https://takyo.rezacrown.fun` sudah langsung terdaftar di `app.json` (`network.whitelist`), jadi paket final `takyo.ehpk` akan langsung mengarah ke server Coolify kamu.
