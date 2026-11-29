# Riset Komprehensif: Heads Up — Even Realities Hackathon by TVM Ventures & Daos Hub

> **Tanggal Snapshot Riset:** Diperbarui **25 November 2026** (Hari ke-3 Build Week — **sisa 5 hari menuju deadline**)  
> **Sumber Primer Utama:** Halaman resmi [DoraHacks](https://dorahacks.io/hackathon/even-realities/detail), katalog live [Even Hub Catalogue](https://hub.evenrealities.com/catalogue) (`/api/v1/storefront/*`), dokumentasi resmi [Even Hub](https://hub.evenrealities.com/docs/get-started/overview), inspeksi langsung paket npm `@evenrealities/even_hub_sdk@0.0.16`, `@evenrealities/evenhub-cli@0.2.0`, `@evenrealities/evenhub-simulator@0.9.5`, `@evenrealities/pretext@0.1.4`, repositori resmi [`github.com/even-realities`](https://github.com/even-realities), situs resmi [TVM Ventures](https://tvm.ventures/) & [Daos Hub](https://daoshub.xyz/), serta dokumentasi & Terms of Service API resmi tiap layanan track.

---

## 1. Ringkasan Eksekutif

1. **Esensi Hackathon (Update 25 Nov):** Build week online 7 hari (**23–29 Nov 2026**, kini **sisa 5 hari**, **480 hacker terdaftar**, **54 build sudah masuk**) dengan total hadiah **$10.000 USDT (dibayar via jaringan TON tanpa KYC!) + hingga 10 pasang kacamata Even G2** + **fast-track pitch ke TVM Ventures & partner VC** + **Demo Day di Daos Hub, Dubai (3 Des 2026, bisa remote)** ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail)).
2. **Kriteria Kunci yang Dinilai Pertama:** **"Read and write" (25%)** + **"Usefulness on G2" (30%)** = **55% total nilai**. Aplikasi terbaik menampilkan *satu hal penting dalam satu lirikan* (bukan dashboard penuh), lalu memungkinkan user bertindak dalam hitungan detik (suara singkat atau 1 tap R1 ring / temple dengan smart default atau AI draft) ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail)).
3. **Posisi Chain & Organizer:** Secara aturan, hackathon ini **chain-agnostic** (Track 01, 03, 04 bahkan tidak butuh blockchain; Track 02 mencakup Polygon/Polymarket, Hyperliquid L1, dan multi-chain Trust Wallet). Namun secara strategis, lead organizer **TVM Ventures** (*TON Virtual Machine* Ventures, dana $100M dipimpin eks-Presiden TON Foundation Steve Yun) sangat kuat di ekosistem **Telegram + TON/Gram**—dipertegas oleh hadiah khusus **$1.000 Best Telegram Integration**, posisi **Gram Wallet** pertama di Track 02, dan update resmi halaman DoraHacks bahwa **seluruh hadiah dibayarkan dalam USDT on TON (no KYC)** ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail), [TVM Ventures](https://tvm.ventures/)).
4. **Peta Katalog Live (`hub.evenrealities.com/catalogue`) & Kompetitor (54 Build DoraHacks):**
   - **Di Store Resmi Even Hub Catalogue:** Sudah ada **7+ aplikasi chat Telegram**, viewer Discord/Slack/Gmail/Calendar/Notion, ticker saham/kripto read-only, dan 6 remote controller Claude Code PC — **tetapi NOL aplikasi untuk `Polymarket`, `Hyperliquid`, `Gram Wallet / TON`, `Trust Wallet`, `Binance`, `OKX`, `Bybit`, `Coinbase`, `Interactive Brokers`, maupun `OpenRouter`!**
   - **Di DoraHacks (54 Build per 25 Nov):**
     - *Padat:* Bot Telegram inbox + AI reply (`TG Glance`, `TeleGlance`, `Glance Desk`, `Heads Up`, `TapBack`, `OpticSentry OS`) dan ticker/paper-bet lokal Polymarket & Hyperliquid (`PaperPoly`, `PolyGlance`, `GlanceFi`, `PerpWatch`, `CryptoGlance`).
     - *Mulai terisi namun masih jarang:* Track 04 kedatangan `Coral` (Calendar + Gmail + Claude) dan 1 app task Notion; Track 03 kedatangan `FUSE Session` (paper ledger lokal dari market data publik Binance).
     - *Masih 100% Kosong (Zero-Competition White Space):* **Gram Wallet / TON (`@ton/mcp`)**, **Trust Wallet (`twak`)**, **eksekusi API nyata di Bybit Demo / OKX Demo**, dan **Telegram Business Bot + Telegram Mini App companion**.
5. **Jebakan Teknis & Legal/ToS Kritis:**
   - **Deadline:** `29 Nov 2026, 23:59 GMT+4` = **`19:59 UTC`** = **`30 Nov 2026, 02:59 WIB`** / **`03:59 WITA`** = `29 Nov 11:59 AM UTC-8`.
   - **Aturan Baru Terungkap — Telegram API Terms (`core.telegram.org/api/terms`):** Untuk klien **MTProto (`api_id`)**, **Klausul 1.5 melarang penggunaan data Telegram untuk AI/ML**, Klausul 1.4 melarang *ghost mode*, Klausul 2.3/2.4 **melarang kata `"Telegram"` di judul app** (kecuali diawali `"Unofficial"`) & melarang logo Telegram, serta Klausul 3.3 mewajibkan tampilnya *sponsored messages* channel! Gunakan **Bot Platform / Business Bot / Mini App** dengan persetujuan eksplisit user (tanpa menyimpan/melatih AI dari pesan) dan jangan pakai kata `"Telegram"` maupun `"Even"` di nama aplikasi!
   - **SDK `0.0.16` Gotchas:** Protobuf menghapus nilai `0` (`CLICK_EVENT` dan `currentSelectItemIndex = 0` datang sebagai `undefined`); `app.json` whitelist wajib **full origin** (`https://api.domain.com`, tanpa wildcard) dan **tidak** mem-bypass CORS; Google OAuth diblokir di WebView; `setBackgroundState` **tidak ada** di SDK `0.0.16` (pakai `bridge.setLocalStorage`).

---

## 2. Detail Acara Hackathon (DoraHacks)

### 2.1 Permukaan Resmi & Metrik Terkini (25 Nov 2026)
- **Halaman Detail:** [dorahacks.io/hackathon/even-realities/detail](https://dorahacks.io/hackathon/even-realities/detail) (**5 hari tersisa**)
- **Tab Tracks:** [dorahacks.io/hackathon/even-realities/tracks](https://dorahacks.io/hackathon/even-realities/tracks)
- **Tab Builds:** [dorahacks.io/hackathon/even-realities/build](https://dorahacks.io/hackathon/even-realities/build) (**480 hacker terdaftar**, **54 build sudah disubmit** per 25 Nov 2026 — naik lebih dari 2× dibanding 23 Nov)
- **Tab Q&A:** [dorahacks.io/hackathon/even-realities/qa](https://dorahacks.io/hackathon/even-realities/qa) (2 thread terbuka masih `0` balasan publik: [#1562269](https://dorahacks.io/discussion/1562269) soal prototipe pra-23 Nov, [#1562270](https://dorahacks.io/discussion/1562270) soal Track 04 + Best Telegram)
- **Profil Organizer:** [dorahacks.io/org/16330](https://dorahacks.io/org/16330) (TVM Ventures)
- **Demo Day (Luma):** Terdaftar sebagai *"Heads Up Hackathon: Demo Day & Awards"* oleh TVM Ventures di Daos Hub Dubai pada 3 Des 2026 pukul 14:00 GMT+4 ([Luma Dubai Crypto](https://luma.com/discover/dubai/crypto); link RSVP klik langsung dari halaman DoraHacks atau [tvm.ventures](https://tvm.ventures/)).

### 2.2 Jadwal Resmi & Rekonsiliasi Zona Waktu
Halaman DoraHacks menetapkan semua jadwal resmi dalam **waktu Dubai (`GMT+4`)**, sedangkan widget header DoraHacks menampilkan **`UTC-8`** (12 jam di belakang Dubai) ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail)):

| Tahapan | Waktu Resmi Dubai (GMT+4) | UTC | WIB (UTC+7) | WITA (UTC+8) | Header DoraHacks (UTC-8, 24j) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Registrasi dibuka** | 18 Nov 2026, 12:00 | 18 Nov, 08:00 | 18 Nov, 15:00 | 18 Nov, 16:00 | `2026/11/18 00:00` |
| **Kickoff & Tech Briefing (Build mulai)** | **23 Nov 2026, 12:00** | 23 Nov, 08:00 | 23 Nov, 15:00 | 23 Nov, 16:00 | `2026/11/23 00:00` |
| **Deadline Submit** | **29 Nov 2026, 23:59** | **29 Nov, 19:59** | **30 Nov, 02:59** | **30 Nov, 03:59** | **`2026/11/29 11:59` (pagi!)** |
| **Judging & Pengumuman Finalis** | 30 Nov – 1 Des 2026 | 30 Nov – 1 Des | 30 Nov – 1 Des | 30 Nov – 1 Des | — |
| **Demo Day & Awards (Daos Hub / Remote)** | **3 Des 2026, 14:00–18:00** | 3 Des, 10:00–14:00 | **3 Des, 17:00–21:00** | **3 Des, 18:00–22:00** | 3 Des, 02:00–06:00 |

### 2.3 Daftar Track & Aplikasi In-Scope
Aturan resmi ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail)): bangun **integrasi inti** pada aplikasi yang terdaftar di track utama Anda. Anda bebas menambahkan tool pendukung (LLM untuk draft balasan, STT, dll.). Jika aplikasi **sungguh-sungguh menghubungkan aplikasi dari beberapa track dalam satu alur** (contoh resmi: Telegram + Hyperliquid), Anda boleh masuk **hingga 2 track**.

> **Catatan Diskrepansi Teks:** Kartu di tab [Tracks](https://dorahacks.io/hackathon/even-realities/tracks) masih memuat kalimat *"Only the listed apps qualify."* Untuk aman 100%, pastikan **integrasi utama** di setiap track yang didaftarkan memakai aplikasi yang terdaftar eksplisit pada tabel di bawah.

| Track | Aplikasi Terdaftar (In-Scope) | Fokus & Contoh Resmi | Hadiah Track |
| :--- | :--- | :--- | :--- |
| **01 · Messaging & News** | **Telegram** (accounts, bots, channels, Mini Apps) · **Discord** · **Slack** | Filter pesan hanya dari chat pilihan; digest singkat channel Telegram/komunitas kripto; balas lewat suara atau approve draft balasan AI | Juara 1: **$1.250 + 1–2 pasang G2**; Juara 2: **$375** |
| **02 · Crypto & DeFi** | **Gram Wallet** · **Polymarket** · **Hyperliquid** · **Trust Wallet** | Cek saldo wallet, live odds, atau posisi terbuka; pasang bet/order testnet lewat suara & konfirmasi 1 tap | Juara 1: **$1.250 + 1–2 pasang G2**; Juara 2: **$375** |
| **03 · Exchanges & Stocks** | **Binance** · **OKX** · **Bybit** · **Coinbase** · **Interactive Brokers** | Pantau PnL, posisi & price alert saat sesi trading; konfirmasi aksi cepat (*"Move $500 from spot to margin? Yes / No"*) | Juara 1: **$1.250 + 1–2 pasang G2**; Juara 2: **$375** |
| **04 · AI Assistants & Work** | **Claude** · **ChatGPT** · **OpenRouter** · **Notion** · **Google Workspace** (Gmail, Calendar, Drive) | Brief singkat sebelum meeting berikutnya; bersihkan inbox dalam 30 detik atau tanya catatan sendiri; balas email/tambah task/geser meeting via suara | Juara 1: **$1.250 + 1–2 pasang G2**; Juara 2: **$375** |
| **Special Prize · Best Telegram Integration** | **Telegram** (accounts, bots, channels, atau Mini Apps) | **Terbuka untuk proyek dari track mana pun** — pemanfaatan Telegram terbaik di G2 | **$1.000** |

*Batas tanggung jawab arsitektur dari penyelenggara:* *"G2 is the display, voice and input layer. Trading, custody and licensing stay with the underlying providers, reached through their APIs."* ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail)).

### 2.4 Rincian Hadiah, Aturan Non-Stacking, Hardware & Finalis
Total prize pool: **$10.000 USDT** (10 proyek pemenang + 1 Community Partner Award) + **hingga 10 pasang Even G2** ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail)):

| Kategori | Jumlah Pemenang | Hadiah Tunai (USDT) | Hardware G2 | Subtotal |
| :--- | :---: | :---: | :---: | :--- |
| **Grand Prize** | 1 | $2.000 | 2 pasang | $2.000 + 2 pasang |
| **Track 1st Place** (×4 track) | 4 | $1.250 / track | 1–2 pasang / track | $5.000 + 4–8 pasang |
| **Track 2nd Place** (×4 track) | 4 | $375 / track | — | $1.500 |
| **Best Telegram Integration** | 1 | $1.000 | — | $1.000 |
| **Community Partner Award** | 1 komunitas | hingga $500 | — | hingga $500 |
| **Total** | **10 proyek + 1 komunitas** | **$10.000** | **6–10 pasang ("up to 10")** | **$10.000 + hingga 10 pasang** |

- **Aturan Non-Stacking Hadiah Tunai:** Satu proyek hanya bisa menerima **satu hadiah tunai**; jika masuk podium di beberapa kategori, proyek mengambil hadiah **tertinggi** dan proyek berikutnya naik peringkat ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail)).
- **Pencairan USDT (Update Resmi 25 Nov):** Halaman DoraHacks kini memperjelas: ***"Cash is paid in USDT on TON within 7 days of Demo Day, no KYC needed."*** (dibayarkan dalam **USDT di jaringan TON** paling lambat 10 Des 2026, **tanpa KYC**) ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail)).
- **Spesifikasi Hadiah Hardware G2:** Dikirim **ke seluruh dunia** oleh Even Realities setelah acara; unit berupa **Even G2 refurbished, berfungsi penuh, lensa standar (non-resep)**. Cincin **Even R1** tidak dicantumkan sebagai bagian dari hadiah.
- **Community Partner Award (hingga $500):** Komunitas dengan poin tertinggi menang (`+1` per peserta dengan submission valid + demo, `+3` per finalis, `+5` per pemenang; minimal **3 submission valid**). Peserta menyebut nama komunitas di kolom registrasi *"How did you hear about this hackathon?"*.
- **Benefit Semua Finalis:** (1) **Fast-track pitch ke TVM Ventures & partner VC**, (2) **Slot demo di Demo Day Dubai** (3 Des, onsite atau remote), (3) **Hackathon merch**.

### 2.5 Kriteria Penilaian (Judging Rubric)
| Kriteria | Bobot | Deskripsi Resmi ([DoraHacks Detail](https://dorahacks.io/hackathon/even-realities/detail)) |
| :--- | :---: | :--- |
| **Usefulness on G2** | **30%** | Menyelesaikan momen nyata sehari-hari, bekerja dalam satu lirikan (*at a glance*) dan *hands-free*. |
| **Read and write** | **25%** | Bertindak cepat: frasa singkat, 1 tap atau R1 ring, memakai smart default / AI draft — bukan dikte panjang. *(Disebut di Overview sebagai "hal yang kami nilai pertama.")* |
| **Technical execution** | **20%** | Berjalan *end-to-end*, reliabel, kode bersih. |
| **UX for display and voice** | **15%** | Jelas di layar monokrom hijau `576 × 288`, natural dengan suara. |
| **Business potential and safety** | **10%** | Ada pengguna & permintaan nyata, berhati-hati dengan data dan uang. |

Juri berasal dari **Even Realities, TVM Ventures, partner venture funds, sponsor, dan Daos Hub** (nama individu juri dan sponsor tambahan belum diumumkan publik per 25 Nov 2026).

### 2.6 Informasi yang Belum Diumumkan Publik (Gap Terverifikasi)
- Nama individu juri, daftar partner VC, dan bounty sponsor tambahan (masih tertulis *"More sponsor prizes may be announced during registration"*).
- URL rekaman kickoff / tips resmi Even Realities saat kickoff / invite link channel komunitas resmi yang diumumkan di kickoff.
- Jawaban resmi penyelenggara untuk [Q&A #1562269](https://dorahacks.io/discussion/1562269) & [Q&A #1562270](https://dorahacks.io/discussion/1562270).
- Aturan pasti alokasi 1 vs 2 pasang G2 untuk Track 1st Place dan durasi pitch per tim di Demo Day *(catatan: jaringan pembayaran USDT & KYC kini sudah terjawab resmi → **USDT on TON, no KYC needed**)*.
- Teks penuh klausul Contribution License di `dorahacks.io/legal/terms` (ditandai sumber sekunder [aihackathon.app](https://aihackathon.app/e/even-realities-heads-up-2026/); cek langsung jika sensitif soal IP).

---

## 3. Organizer, Fokus Chain, Thesis & Branding

### 3.1 TVM Ventures (Lead VC Organizer)
- **Arti "TVM":** **TON Virtual Machine** — mesin eksekusi smart contract dari blockchain **The Open Network (TON)** ([TVM Ventures Press Release](https://www.tvm.ventures/press/tvm-ventures-partners-with-trail-of-bits-to-deliver-ecosystem-wide-security-services-and-defi-standards-in-ton-5yqqb), [The Block](https://www.theblock.co/news/deals/2025-02-03-ton-foundation-steve-yun-tvm-ventures-338477)). Alamat email kontak resmi mereka bahkan `tolk@tvm.ventures` (merujuk pada **Tolk**, bahasa smart contract modern TON).
- **Pendiri & Modal:** Didirikan oleh **Steve Yun** (mantan Presiden/Chairman TON Foundation, kini tetap di Board TON Foundation), berkantor di **Dubai**, meluncurkan dana awal **$100 juta** pada Feb 2025 (tiket seed tipikal $500K–$1M pada valuasi $5M–$10M, ditambah $5M likuiditas DeFi & kemitraan audit dengan **Trail of Bits**). Penasihat yang tercantum di situs resmi: **Anatoly Makosov** (Lead Developer & co-founder TON / TON Core) ([TVM Ventures](https://tvm.ventures/), [The Block](https://www.theblock.co/news/deals/2025-02-03-ton-foundation-steve-yun-tvm-ventures-338477)).
- **Portofolio & Rebrand TON 2026:**
  - Portofolio TON DeFi/PayFi: **Factorial**, **Torch Finance**, **Fiva**, **Memes Lab**, serta partisipasi pada PIPE $558M **TON Strategy Co.** (NASDAQ: TONX) ([TVM Ventures](https://tvm.ventures/)).
  - **Konteks Penting 2026:** Berdasarkan voting tata kelola 15 Juni 2026, Toncoin resmi rebrand menjadi **Gram (`GRAM`)**, dan pada Aug–Nov 2026 Telegram meluncurkan dompet non-kustodial bawaan **Telegram Money — the native Gram wallet** (`WalletTg` di TON, 5 transaksi gasless/hari, sinkron TON Connect, serta **In-Message TON Payment Widgets** per Nov 2026) ([TON Docs](https://docs.ton.org/onboarding/wallet-apps/telegram), [GlobeNewswire](https://www.globenewswire.com/news-release/2026/06/15/3312131/0/en/ton-strategy-company-highlights-toncoin-rebrand-to-gram-as-ton-ecosystem-advances-telegram-native-currency-identity.html), [The Defiant](https://thedefiant.io/news/infrastructure/telegram-adds-in-message-widgets-with-ton-payments)).
- **Branding & Thesis 2026 ("Power. Privacy. Choice."):** ([TVM Ventures](https://tvm.ventures/))
  1. **Empower > Control** — teknologi memberdayakan pengguna, bukan mengontrol.
  2. **Privacy > Extraction** — privasi adalah hak fundamental.
  3. **Freedom > Limit** — teknologi memberi pilihan lebih luas.
  - **Evolusi 3 Tahap TVM (Alasan Mereka Menggelar Hackathon Smart Glasses!):**
    1. *Freedom of Payments (sejak 2018):* **TON / Gram**.
    2. *Freedom of Communications (sejak 2025):* **Telegram Ecosystem** (Mini Apps menjangkau 1B+ pengguna).
    3. *Freedom of Authorization (sejak 2026):* Investasi di **Blackrock Neurotech** (BCI) + antarmuka wearable seperti G2 — mereka memandang **perangkat wearable/HCI sebagai lapisan otorisasi & komunikasi berikutnya** di atas Telegram dan pembayaran on-chain!
- **Apakah Wajib Pakai Chain TON?** **Tidak wajib** secara aturan hackathon (semua track terbuka & Track 02 mencakup Polymarket/Polygon, Hyperliquid L1, Trust Wallet multi-chain). Namun secara strategis, **Telegram + TON/Gram** memiliki *tailwind* terbesar di mata juri TVM Ventures dan untuk peluang **fast-track pitch VC** ([The Block](https://www.theblock.co/news/deals/2025-02-03-ton-foundation-steve-yun-tvm-ventures-338477), [Decrypt](https://decrypt.co/304106/ton-100-million-tvm-ventures)).

### 3.2 Even Realities (Hardware & Platform Partner)
- **Profil & Momentum:** Didirikan 2023 oleh **Will Wang** (CEO, eks-Apple Watch) dan **Tom Ouyang** (CTO), desain kacamata oleh **Philipp Haffmans**; berbasis di Shenzhen & Berlin. Mencapai **valuasi $1 miliar** pada Juli 2026 pasca pendanaan $150M pre-Series B (Meituan, Tencent). Profil pelanggan utama: profesional usia 30–50 (~1/3 eksekutif), >50% di AS plus Eropa, Jepang, Korea, Timur Tengah ([UC Today](https://uctoday.com/even-realities-1b-valuation-enterprise-smart-glasses)).
- **Filosofi Brand ("Quiet Tech"):** *"Technology shouldn't fight for your attention, it should free it."* Kacamata harian ringan 36g, siap lensa resep, **sengaja tanpa kamera dan tanpa speaker** demi privasi dan kenyamanan sosial di ruang rapat — sangat selaras dengan prinsip *"Privacy > Extraction"* milik TVM Ventures ([Even Realities G2](https://www.evenrealities.com/smart-glasses)).
- **Momentum Ekosistem Even Hub:** Diluncurkan 3 April 2026 (~38–50 plugin awal), berkembang menjadi **200+ plugin publik** di katalog web `hub.evenrealities.com/catalogue` (Okt 2026) dan **Even G2 Enterprise SDK** (10 Nov 2026) ([Constella](https://www.constella.app/blog/best-even-g2-apps), [Even Realities Blog](https://www.evenrealities.com/blogs/news/introducing-the-even-g2-enterprise-sdk)). Saat ini jenis ekstensi yang live adalah **Plugins**; dashboard widgets & AI skills masih di roadmap ([Even Hub Overview](https://hub.evenrealities.com/docs/get-started/overview)).

### 3.3 Daos Hub (Co-Organizer Komunitas & Venue Demo Day)
- **Profil:** Hub kolaborasi & event Web3/AI berbasis keanggotaan seluas 19.375 sq ft di lantai 51–52 **Business Central Tower B, Dubai Internet City, Dubai** ([Daos Hub](https://daoshub.xyz/)). Dipimpin **Alona Khora** (CEO) & **Alyona Kuchinska** (Comms).
- **Peran Ekosistem & Timing Emas:** Rutin menggelar *Startup Pitch Nights* & *VC & Angel Investors Connect* (pernah bersama TON Ventures, DWF Labs, Borderless Capital) serta terhubung erat dengan komunitas TON ([Luma Daos Hub](https://luma.com/daoshub)). **Demo Day (3 Des 2026)** berlangsung tepat setelah **Daos Digital Assets Week** dan selama pekan **Blockchain Life 2026** di Dubai — konsentrasi VC & founder global sedang memuncak!

---

## 4. Spesifikasi Hardware (Even G2 & R1) & Teknis Even Hub SDK

### 4.1 Spesifikasi Hardware Even G2 & R1 Smart Ring
Sumber primer: [G2 Specs](https://support.evenrealities.com/hc/en-us/articles/13499229138959-Specifications), [G2 Battery](https://support.evenrealities.com/hc/en-us/articles/13499279151375-Battery-Charging), [R1 Specs](https://support.evenrealities.com/hc/en-us/articles/13500531254159-Specs), [How to Control](https://support.evenrealities.com/hc/en-us/articles/13772400722063-How-to-Control), [Even Insider G2 Architecture](https://www.evenrealities.com/blogs/even-insider/how-we-rebuilt-g2-from-the-inside-out), [Even Hub Overview](https://hub.evenrealities.com/docs/get-started/overview).

| Aspek | Even G2 Smart Glasses | Implikasi Desain & Engineering |
| :--- | :--- | :--- |
| **Layar** | Dual graded-grating waveguide Micro-LED hijau; **Canvas SDK: `576 × 288 px` per mata** *(panel optik fisik: 640×350)*; **4-bit greyscale (16 tingkat `0–15`)**, 27.5° FoV, 60 Hz, 1.200 nits | `0` = transparan penuh; `15` = hijau maksimal. `textColor` mengekspos 5 level kecerahan (`0–4`, default `4`). Selalu bangun layout untuk `576 × 288`. |
| **Audio / Mikrofon** | **Array 4 mikrofon** terarah | SDK menerima stream **mono 16 kHz, signed 16-bit little-endian PCM (`s16le`)** (~32 KB/s). SDK `0.0.14+` menambahkan `direction` & `speakerRole` (`self`/`other`/`unknown`). **Tidak ada STT bawaan** — kirim PCM ke STT sendiri. |
| **Absen (Sengaja)** | **TIDAK ADA kamera, speaker, atau haptic** di kacamata | Tidak bisa memutar audio di kacamata. (Bisa memanggil kamera/album/mic **HP** lewat bridge SDK dengan izin.) |
| **Input Sentuh** | Touchpad kapasitif di **kedua tangkai (kiri & kanan)** + opsional **Even R1 Smart Ring** (keramik zirkonia, IP68, 3–4 hari baterai) | Gestur identik antara tangkai & R1: single tap, double tap, swipe atas/bawah, tap+long-press (menu), long-press & release. Sumber input bisa dibedakan via `EventSourceType` (`GLASSES_L`, `GLASSES_R`, `RING`). *Catatan: sensor kesehatan R1 (PPG/HR/SpO2/suhu) **belum** diekspos ke SDK publik.* |
| **Sensor & Koneksi** | IMU (akselerometer/giroskop) + kompas + wear-detection; **BLE 5.4 PAwR** (kabel FPC 0.1mm antar lensa); baterai 192 mAh (~2 hari) + casing 2000 mAh | **Semua kode plugin jalan di WebView HP**, hanya paket protobuf UI/event/audio yang melintasi BLE. Bandwidth BLE adalah bottleneck utama (gambar full-screen ~800 ms, serialisasi call wajib). |
| **Engine Render** | Embedded RTOS menjalankan **LVGL v9** | Font firmware tunggal tetap (**tinggi baris 27 px**, tinggi item list **40 px**, rata kiri saja, tanpa custom font/bold/italic). Ukur wrapping pixel-akurat memakai `@evenrealities/pretext`. |

### 4.2 Paket npm Resmi `@evenrealities/*` & Repositori GitHub
Diverifikasi langsung via `registry.npmjs.org` dan `gh api orgs/even-realities/repos` (23 Nov 2026):

| Paket npm | Versi Terbaru | Peran & Catatan |
| :--- | :---: | :--- |
| `@evenrealities/even_hub_sdk` | **`0.0.16`** | SDK resmi TS/ESM+CJS (`minAppVersion: "2.2.10"`). **Perhatikan underscore (`even_hub_sdk`)!** |
| `@evenrealities/evenhub-cli` | **`0.2.0`** | CLI resmi (`evenhub` / `eh`) + Rust WASM `.ehpk` packer. **Sudah terinstall di VM ini.** |
| `@evenrealities/evenhub-simulator` | **`0.9.5`** | Desktop simulator resmi (Rust + Tauri + LVGL v9 + WebView native + HTTP automation API). **Sudah terinstall di VM ini.** |
| `@evenrealities/pretext` | **`0.1.4`** | Pengukur lebar/wrapping font LVGL pixel-akurat (`getTextWidth`, `measureTextWrap`, `pxTruncate`). |
| `@evenrealities/even-terminal` | `0.10.5` | CLI AI coding resmi Even untuk G2. |

**Repositori GitHub Resmi (`https://github.com/even-realities`):**
- [`evenhub-templates`](https://github.com/even-realities/evenhub-templates) — 4 starter Vite+TS resmi: **`minimal`**, **`asr`**, **`image`**, **`text-heavy`**.
- [`everything-evenhub`](https://github.com/even-realities/everything-evenhub) — Plugin agent skills resmi & checklist QA/simulator.
- [`EH-InNovel`](https://github.com/even-realities/EH-InNovel), [`EvenDemoApp`](https://github.com/even-realities/EvenDemoApp), [`enterprise_sdk`](https://github.com/even-realities/enterprise_sdk), [`feedback`](https://github.com/even-realities/feedback).

### 4.3 Model Pemrograman `@evenrealities/even_hub_sdk@0.0.16`
Diverifikasi langsung dari `dist/index.d.ts` (1.536 baris) dan `dist/index.cjs` paket `@evenrealities/even_hub_sdk@0.0.16`:

#### A. Urutan Inisialisasi & Siklus Hidup Halaman
1. `const bridge = await waitForEvenAppBridge()` — wajib di-`await` sebelum memanggil method apa pun.
2. Daftarkan `bridge.onLaunchSource(cb)` (`'appMenu' | 'glassesMenu'`) dan `bridge.onEvenHubEvent(cb)`.
3. Panggil `await bridge.createStartUpPageContainer(...)` **tepat satu kali** di awal (`0=success`, `1=invalid`, `2=oversize`, `3=outOfMemory`).
4. Operasi selanjutnya:
   - **`textContainerUpgrade(...)`** — update teks/warna **tanpa flicker** di tempat (cocok untuk live tick/transcript; `containerID` & `containerName` harus identik; `contentOffset: 0, contentLength: 0` untuk replace penuh).
   - **`rebuildPageContainer(...)`** — gambar ulang penuh saat mengubah struktur container, item list, atau `menuObject` (sedikit flicker; **hati-hati: jika `menuObject` tidak disertakan, menu kontekstual akan terhapus!**).
   - **`updateImageRawData(...)`** — kirim PNG/JPEG/BMP atau Gray8/Gray4 ke `ImageContainerProperty` yang sudah ada. **Wajib serial** (antrekan promise; call paralel bisa memutus BLE). SDK `0.0.12+` otomatis mengompresi LZ4.
   - **`shutDownPageContainer(1)`** — **aturan wajib QA Even Hub:** double-tap di halaman root **HARUS** memanggil `shutDownPageContainer(1)` (dialog konfirmasi keluar sistem). Jangan cleanup resource sebelum dialog dikonfirmasi — lakukan cleanup saat menerima `SYSTEM_EXIT_EVENT (7)` atau `ABNORMAL_EXIT_EVENT (6)`.

#### B. Container Primitives & Batas Keras
- **Batas per halaman:** `containerTotalNum` **1–12**; maksimal **8 `textObject`**, **4 `listObject`** (gabungan teks+list ≤ 8), **4 `imageObject`**, **1 `menuObject`** (1–10 item).
- **Event Capture:** Tepat **1 container** (`Text` atau `List`, **bukan `Image`**) men-set `isEventCapture: 1`. Untuk layar gambar, letakkan `TextContainerProperty` full-screen (`content: ' '`, `isEventCapture: 1`) di belakangnya.
- **`zOrderIndex` (SDK `0.0.12+`):** Bersifat *all-or-nothing* per halaman — set unik di semua container atau tidak di satu pun.
- **`TextContainerProperty`:** `x/width: 0..576`, `y/height: 0..288`, `borderWidth: 0..5`, `borderColor: 0..15`, `borderRadius: 0..10`, `paddingLength: 0..32`, `textColor: 0..4` (SDK `0.0.14+`), `content` maks **999 bytes / 1.000 char** pada create/rebuild dan **1.999 bytes / 2.000 char** pada `textContainerUpgrade` (~400–500 char / ~10 baris muat 1 layar).
- **`ListContainerProperty`:** 1–20 item (`itemName` maks **63 bytes** per item), scroll ditangani native oleh firmware, update item wajib via `rebuildPageContainer`.
- **`ImageContainerProperty`:** `width: 20..288`, `height: 20..144` (diperluas dari 200×100 lama; verifikasi `index.d.ts` L447–450).
- **`MenuContainerProperty` (SDK `0.0.14+`):** 1–10 item (`itemName` maks **32 UTF-8 bytes**, idealnya ≤16 char ASCII), dibuka lewat *tap lalu long-press*, menghasilkan `event.menuItemClickEvent ({ itemID })`.

#### C. Event Routing & Jebakan Protobuf Zero-Value Omission
`OsEventTypeList`: `0=CLICK_EVENT`, `1=SCROLL_TOP_EVENT`, `2=SCROLL_BOTTOM_EVENT`, `3=DOUBLE_CLICK_EVENT`, `4=FOREGROUND_ENTER_EVENT`, `5=FOREGROUND_EXIT_EVENT`, `6=ABNORMAL_EXIT_EVENT`, `7=SYSTEM_EXIT_EVENT`, `8=IMU_DATA_REPORT`, `9=LONG_PRESS_EVENT`, `10=LONG_PRESS_RELEASE_EVENT`.

> **JEBAKAN KRITIS #1 (Protobuf Zero Omission):** Karena `CLICK_EVENT = 0` dan `currentSelectItemIndex = 0`, wire protobuf menghilangkan keduanya sehingga tiba sebagai `undefined`! **Wajib** cek keberadaan amplop (`sysEvent` / `textEvent` / `listEvent`) terlebih dahulu, dan selalu cek `DOUBLE_CLICK_EVENT` sebelum fallback ke `CLICK_EVENT`:
> ```ts
> function eventTypeOf(envelope?: { eventType?: OsEventTypeList }): OsEventTypeList | null {
>   if (!envelope) return null;
>   return envelope.eventType ?? OsEventTypeList.CLICK_EVENT;
> }
> ```
> **JEBAKAN KRITIS #2 (`FOREGROUND_EXIT_EVENT`):** Event `4` & `5` juga terpicu saat user membuka/menutup Contextual Menu — **jangan** mematikan mic atau tear-down state di `FOREGROUND_EXIT_EVENT`; gunakan `SYSTEM_EXIT_EVENT (7)` / `ABNORMAL_EXIT_EVENT (6)`.

#### D. Audio, Storage & Phone APIs
- **Mikrofon:** `bridge.audioControl(true, AudioInputSource.Glasses | AudioInputSource.Phone)` → streaming `event.audioEvent.audioPcm` (`Uint8Array` 16 kHz s16le mono; di simulator 100 ms / 3.200 byte per chunk). `Glasses` wajib setelah `createStartUpPageContainer` dan butuh izin `g2-microphone`.
- **Storage Persisten:** **Selalu pakai `bridge.setLocalStorage(k, v)` / `bridge.getLocalStorage(k)`** (di-sandbox per `package_id`, bertahan saat WebView Flutter di-restart), bukan hanya `window.localStorage`. Debounce penulisan agar tidak berebut kanal BLE.
- **Phone APIs:** `getAppLocation` / `startAppLocationUpdates` (izin `location`), `pickImageFromAlbum` (`album`), `captureImageFromCamera` (`camera`), `getDeviceInfo` / `onDeviceStatusChanged`, `getUserInfo`.

### 4.4 Batasan Keras Platform, `app.json`, `.ehpk` & Audit Version-Drift
1. **Satu Aplikasi Aktif:** Tidak ada background rendering, push alert ke lensa, atau akses notifikasi OS dari app lain ([DoraHacks](https://dorahacks.io/hackathon/even-realities/detail), [FAQ](https://hub.evenrealities.com/docs/reference/faq)).
2. **Dua Gerbang Jaringan (Whitelist + CORS):** Setiap domain harus tercantum di `app.json` (`permissions` -> `{ name: "network", desc, whitelist }`) **DAN** server wajib mengirim header CORS (`Access-Control-Allow-Origin`, serta `OPTIONS 204` preflight untuk custom header/JSON). Sesuai [`/docs/build/networking`](https://hub.evenrealities.com/docs/build/networking), setiap entri whitelist **wajib berupa full origin (`https://api.example.com`) — hostname telanjang dan wildcard (`*.example.com`) TIDAK didukung**, serta produksi wajib `https://`. Jangan pernah taruh API key di `.ehpk` — wajib proxy backend.
3. **Blokir Google OAuth & Absennya System Browser Deep-Link:** Google memblokir OAuth di embedded WebView (`Error 403: disallowed_useragent`), dan Even Hub belum memiliki `window.open(url, '_system')`. **Pola solusi resmi:** halaman login eksternal / **Telegram Mini App** + **6-digit pairing code** → plugin poll backend & simpan token sesi di `bridge.setLocalStorage`.
4. **Tes 5 Menit Locked-Phone & Aturan Email Developer Portal:** Android WebView dapat men-suspend proses saat layar terkunci (WS putus, mic berhenti, state RAM hilang). Persistensi state di `bridge.setLocalStorage` + reconnect otomatis saat foreground wajib ada ([Background Lifecycle](https://hub.evenrealities.com/docs/build/background-lifecycle)). Selain itu, sesuai [`/docs/learn/videos` (EP 03 & EP 05)](https://hub.evenrealities.com/docs/learn/videos), jika menguji di kacamata fisik atau submit ke portal (`https://evenhub.evenrealities.com`), **email akun developer portal WAJIB sama dengan email login aplikasi Even Realities di HP**.
5. **Skema `app.json` Exact (dari Zod Validator `evenhub-cli@0.2.0`):**
   - `package_id`: `/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/` (huruf kecil reverse-DNS, tanpa hyphen/underscore).
   - `edition`: `"202601"`.
   - `name`: maks **20 karakter**, **DILARANG mengandung kata `"Even"`** (ditolak QA Even Hub) maupun **`"Telegram"`** (dilarang Telegram API ToS 2.3).
   - `version`: strict `x.y.z` (*fix-forward* saja, tidak bisa rollback versi yang sudah publish — [`/docs/ship/app-submission`](https://hub.evenrealities.com/docs/ship/app-submission)); `min_sdk_version`: `"0.0.16"`; `entrypoint`: `"index.html"`.
   - `permissions`: **array objek** (bukan map!) dengan `name` dari: `"g2-microphone" | "phone-microphone" | "album" | "location" | "network" | "camera"` + `desc` (1–300 char) + `whitelist` khusus `"network"`.
   - `supported_languages`: array dari `"en" | "de" | "fr" | "es" | "it" | "zh" | "ja" | "ko"`.
   - Pack command: `evenhub pack app.json dist --sdk-ver 0.0.16 -o app.ehpk` (format biner custom magic `EHPK` + kompresi Zstandard, batas praktis ~10 MB; ikon store jika diupload: PNG tepat `24×24 px`, 1-bit `#F4F4F4`/transparan, grid blok `2×2`).
6. **4 Temuan Version-Drift & Bug Penting (Hasil Inspeksi Source Code):**
   - ❌ `setBackgroundState` / `onBackgroundRestore` (yang disebut di `everything-evenhub`) **TIDAK ADA** di `@evenrealities/even_hub_sdk@0.0.16` → gunakan `bridge.setLocalStorage`.
   - ✅ `eventSource` pada `LONG_PRESS_EVENT` / `LONG_PRESS_RELEASE_EVENT` **sudah tersedia** di SDK `0.0.15–0.0.16` (meski halaman docs lama menyebut absen).
   - ⚠️ **Bug `shadow-timers` di SDK `0.0.16`** ([`everything-evenhub#47`](https://github.com/even-realities/everything-evenhub/issues/47)): import SDK mem-patch `setTimeout`/`setInterval` mulai ID `1` yang bisa bertabrakan dengan timer native pra-import. **Mitigasi:** selalu import `@evenrealities/even_hub_sdk` paling awal di entrypoint.
   - ⚠️ `evenhub-templates` masih mem-pin SDK `0.0.10` / CLI `0.1.12` / Simulator `0.7.2` — **upgrade ke `0.0.16` / `0.2.0` / `0.9.5`** saat scaffold.

### 4.5 Catatan Tooling & Lingkungan VM Cloud vs Lokal
- **`evenhub-cli@0.2.0` & `evenhub-simulator@0.9.5`** sudah terinstall global di VM ini.
- **Status Simulator di VM Linux (Ubuntu 24.04):** `xvfb-run` sudah ada; biner `sim-linux-x64` hanya kekurangan 1 paket sistem: `libwebkit2gtk-4.1-0` (`libwebkit2gtk-4.1.so.0` & `libjavascriptcoregtk-4.1.so.0`). Begitu diinstall (`sudo apt-get install -y libwebkit2gtk-4.1-0`), simulator dapat berjalan **headless di VM ini** dengan control plane HTTP untuk pengujian & verifikasi visual otomatis:
  ```bash
  xvfb-run -a evenhub-simulator http://localhost:5173 --automation-port 9898
  ```
  - `GET /api/screenshot/glasses` → PNG RGBA `576×288` (pertahankan channel alpha; konversi ke RGB membuat seluruh gambar hijau solid!).
  - `GET /api/screenshot/webview` · `GET /api/console` · `POST /api/input` (`up`, `down`, `click`, `double_click`, `long_press`, `long_press_release`, `context_menu`).
- **Yang tetap lebih optimal di mesin lokal / hardware fisik:** interaksi GUI langsung, mikrofon live untuk demo video 3 menit (simulator mem-feed mic desktop ke PCM 16 kHz), serta verifikasi `onDeviceStatusChanged`, `imuData`, BLE latency, dan 5-minute locked-phone test.

---

## 5. Ekosistem Produk, Katalog Live Even Hub & Kompetitor (Update 25 Nov)

### 5.1 Fitur Bawaan G2 App v2.4.0 (JANGAN Diduplikasi!)
Menurut [Even AI Docs](https://support.evenrealities.com/hc/en-us/articles/14274515708559-Even-AI) & [Audit Hinty (Nov 2026)](https://www.hinty.eu/blog/even-hub-apps), G2 sudah memiliki fitur bawaan kuat: **Conversate + Pro Mode** (live captions, AI Cues, Prep Notes, ringkasan pasca-meeting, Knowledge Base beta), **Even AI** ("Hey Even", memory), **Teleprompt, Translate, Navigate, QuickList/QuickNote, Dashboard, Notifications, R1 Health**. Hindari membuat kloningan read-only dari fitur-fitur ini.

### 5.2 Audit Live Katalog Resmi [`hub.evenrealities.com/catalogue`](https://hub.evenrealities.com/catalogue) (via `/api/v1/storefront/*`, 25 Nov 2026)
DoraHacks secara eksplisit berpesan: *"Browse the Even Hub catalogue before you pick an idea... Build something new, or something clearly better."* Query langsung ke endpoint publik Storefront Even Hub (`/api/v1/storefront/discovery` & `/api/v1/storefront/search`) menunjukkan peta nyata saat ini:

- **Editor's Choice (`month_picks`):** `OcuClaw` (`com.akelu.ocuclaw`), `Messages / Message Lens` (`solutions.pleiades.evenmessages`, butuh Beeper Desktop), `Books` (`com.books.eveng2`), `MiraiRadio / Live News` (`com.mrvr.mirairadio`), serta 36 plugin unggulan (`Weather`, `Navigaze`, `DisplayPlus Music`, `Timer`, `Visionote`, `IRIS`, `Hiking HUD`, `G2 Component Gallery`, dll.).
- **Status per Kategori Track di Store Resmi Even Hub:**
  - **Telegram, Discord & Slack (SUDAH BANYAK VIEWER DASAR):**
    - *Telegram (7+ app sudah rilis!):* `G2 Telegram Viewer` (`com.hamada.g2telegram`), `G2Telegram` (`com.demian.g2telegram`), `Talks - Telegram` (`com.kwaki.g2`), `Elegram` (`com.elegram` — *"Read, Write and Send Telegram messages"*), `G2gram` (`com.coderred.g2gram` & `com.tatelog.g2gram`), `Relay Sight` (`com.kickstartcrew.relaysight`), `Chesly: All Messages` (`com.chesly.g2` — chat + email tanpa PC), dan `Messages / Message Lens` (via Beeper). **Implikasi:** sekadar viewer/pengirim chat Telegram biasa bukan hal baru di Even Hub!
    - *Discord & Slack:* `Discord Lens` (`com.sixamo.discordlens`), `Slack Lens` (`com.okazakitomoki.slacklens`), `G2 Slack Viewer` (`me.tqo.g2slackviewer`).
  - **Track 02 — `Gram Wallet`, `Polymarket`, `Hyperliquid`, `Trust Wallet` (100% KOSONG DI STORE!):**
    - Pencarian `polymarket` → **`0` aplikasi**.
    - Pencarian `hyperliquid` → **`0` aplikasi**.
    - Pencarian `gram` / `ton` / `trust` → **`0` aplikasi wallet TON/Gram maupun Trust Wallet** (hanya ada `Fone Protocol` di pencarian `wallet`, serta ticker read-only `Crypto Ticker`, `Crypto HUD`, `Candles`, `My Markets`, `Edgeflare.app`, `Market Dashboard`).
  - **Track 03 — `Binance`, `OKX`, `Bybit`, `Coinbase`, `Interactive Brokers` (100% KOSONG DI STORE!):**
    - **`0` aplikasi trading untuk kelima bursa tersebut** di Even Hub Catalogue (hasil pencarian hanya fuzzy match tak terkait atau ticker harga umum `BTC Maxi`, `ER Market`, `Stock Tracker Pro`).
  - **Track 04 — `Claude`, `ChatGPT`, `OpenRouter`, `Notion`, `Google Workspace`:**
    - *Claude:* Ada 6 app, namun **keenamnya khusus remote terminal Claude Code di PC** (`Claude Remote`, `Claude Code G2`, `Claude Code HUD`, `QuotaLens`) — bukan asisten kerja harian!
    - *OpenRouter:* **`0` aplikasi produktivitas nyata** (hanya `Optician G2 Demo`).
    - *ChatGPT / Agent:* `Dots Shortcuts`, `Dot Link`, `dot Talk`, `Dots Lens`, `OcuClaw`, `COS Glasses`.
    - *Notion, Gmail, Calendar, Drive & Meeting:* `Notion` database browser (`com.contionmig.notion`), `Notion Talk`, `Notion Vision`, `Ultimate Brain (GTD)`, `Gmail Inbox`, `Soveli Mail` (baca & balas Gmail), `Chesly`, 6 viewer `Calendar` read-only, `Docs Reader`, `AI Second Brain` (`com.constella.glasses`), `Meeting Map`, `Meeting Notes`, `Sensemaker`, `Logic Lens`.

### 5.3 Audit Perkembangan 54 Build di DoraHacks (Update 25 Nov 2026)
Jumlah build naik dari **26 (Hari ke-1) → 54 (Hari ke-3)** ([DoraHacks Builds](https://dorahacks.io/hackathon/even-realities/build)):

| Track | Kompetitor Menonjol per 25 Nov | Pola Dominan & Kekuatan Kompetitor | Celah Diferensiasi yang Masih Terbuka Lebar |
| :--- | :--- | :--- | :--- |
| **01 · Messaging & News** | **Sangat Padat (12+ build):** `TapBack` (MTProto Telethon + whisper.cpp, 199 unit tests, anti-AI sesuai ToS 1.5!), `Glance Desk` (CF Worker + OpenRouter + 52 tests + pairing 6-digit), `Heads Up`, `TG Glance`, `TeleGlance`, `OpticSentry OS`, `GlanceReply`, `Balas Kilat` | Standar teknis di Track 01 sangat tinggi (unit test puluhan-ratusan, simulator automation, argumen kepatuhan ToS Telegram). | Hindari head-to-head murni di inbox Telegram. Gunakan **Telegram Mini App + Business Bot / In-Message Widget** sebagai jembatan aksi lintas-track (ke **Gram Wallet**, **Bybit/OKX**, atau **Workspace**). |
| **02 · Crypto & DeFi** | **Padat di Polymarket/HL (12+ build):** `PaperPoly` (live backend + whisper.cpp), `PolyGlance`, `GlanceFi`, `GlanceFi G2`, `GlanceDesk` (candlestick + risk numpad), `PerpWatch`, `CryptoGlance`, `LensFi`, `Glass Wallet` (BNB) | Mayoritas read-only atau paper-bet lokal di Polymarket & Hyperliquid. | **MASIH NOL** build untuk **Gram Wallet / TON (`@ton/mcp`)** dan **MASIH NOL** untuk **Trust Wallet (`twak`)**! Padahal hadiah hackathon sendiri dibayar dalam **USDT on TON**! |
| **03 · Exchanges & Stocks** | **Masih Sepi (3–4 build):** `FUSE Session` (5 layar paper ledger dari market data publik Binance, sudah mengimplementasikan prompt *"Move $500 from spot to margin?"* secara lokal), `TickGlance`, `Binance Session` | Semuanya masih **tanpa akun bursa & 100% simulasi lokal** di atas feed publik Binance (*"no order ever leaves the device"*). | **MASIH NOL** aplikasi yang mengeksekusi **order, TP/SL, & transfer margin stateful nyata ke API bursa resmi** seperti **Bybit V5 Demo (`api-demo.bybit.com`)** atau **OKX V5 Demo (`x-simulated-trading: 1`)**! |
| **04 · AI Assistants & Work** | **Mulai Terisi tapi Masih Jarang (3–4 build):** `Coral: a tiny work buddy on your G2` (karakter piksel + Google Calendar + Gmail + Claude: brief 5 menit pra-meeting & balas email), 1 app task Notion (`today at a glance`), `FixGuide AI` | `Coral` sudah mengambil sudut *Calendar + Gmail + Claude* murni dengan maskot piksel, namun **belum menyentuh Notion, Google Drive, OpenRouter, maupun integrasi lintas-track Telegram**. | Alur kerja lintas-ekosistem (**Notion + Calendar/Drive + OpenRouter/Claude + aksi lintas-track ke Telegram**) masih sangat kompetitif, meski tidak lagi sendirian seperti Hari ke-1. |

---

## 6. Riset API Primer per Track & Speech-to-Text (STT)

### 6.1 Track 01 — Messaging & News (+ Best Telegram Integration $1.000)

> **TEMUAN HUKUM / KEPATUHAN KRITIS — Telegram API Terms of Service ([`core.telegram.org/api/terms`](https://core.telegram.org/api/terms)):**  
> Aturan DoraHacks mewajibkan *"Respect the terms of the services you integrate."* Verifikasi langsung pada dokumen resmi **Telegram API Terms of Service** (yang mengikat semua aplikasi klien **MTProto / `api_id`** seperti Telethon/GramJS/TDLib) mengungkap 4 aturan keras:
> 1. **Klausul 1.5 (Larangan AI pada Data Platform):** *"Prohibited from using, accessing or aggregating data obtained from the Telegram platform to train, fine-tune or otherwise engage in the development, enhancement or deployment of artificial intelligence, machine learning models and similar technologies."* (Kompetitor `TapBack` secara eksplisit menjadikan klausul ini alasan tidak mengirim chat MTProto ke LLM!)
> 2. **Klausul 1.4 (Larangan Ghost Mode):** Dilarang melakukan aksi tanpa izin user atau memanipulasi status `read`, `typing`, maupun `online/last seen`.
> 3. **Klausul 2.3 & 2.4 (Nama & Logo):** Judul aplikasi **DILARANG memuat kata `"Telegram"`** (kecuali diawali `"Unofficial"`), dan **dilarang memakai logo resmi Telegram**.
> 4. **Klausul 3.3 (Sponsored Messages):** Klien MTProto yang menampilkan **channel Telegram** **WAJIB** menampilkan pesan sponsor resmi Telegram.
>
> **Strategi Aman Kepatuhan:** Gunakan **Telegram Bot Platform (`https://telegram.org/tos/bot-developers`) — Bot API, Business Bot Connection, dan Telegram Mini Apps (TMA)** di mana user secara sadar mengotorisasi bot/TMA hanya pada chat/aksi yang ia minta, jangan pernah menyimpan/mengagregasi pesan user atau melatih model AI, sediakan mode deterministik/lokal atau pemrosesan *ephemeral* atas perintah eksplisit user, dan **jangan gunakan kata `"Telegram"` maupun `"Even"` pada nama aplikasi**.

| Layanan | Auth & Akses | Limit & Kemampuan Utama | Gotcha Kritis untuk G2 |
| :--- | :--- | :--- | :--- |
| **Telegram Bot API** ([Docs](https://core.telegram.org/bots/api)) | Bot token (`@BotFather`) + webhook di backend | 30 msg/s global, 1 msg/s/chat, 20 msg/m/grup; Bot API 10.x mendukung HTML widget & ephemeral message ([Changelog](https://core.telegram.org/bots/api-changelog)) | Bot standar tidak bisa membaca DM pribadi user dan mengirim pesan atas nama `@Bot`. |
| **Telegram Business Bot API** ([Docs](https://core.telegram.org/bots/api)) | User menghubungkan bot di pengaturan Telegram Business (fitur Telegram Premium) | Menerima `business_message` dari DM pribadi pilihan user; membalas dengan `business_connection_id` **tampil atas nama & avatar user asli** | **Berada di bawah payung Bot Platform**, tanpa kredensial sesi MTProto penuh. Hanya mencakup chat 1:1 (kombinasikan dengan Bot API untuk grup). |
| **Telegram MTProto (GramJS / TDLib)** ([MTProto](https://core.telegram.org/mtproto), [Terms](https://core.telegram.org/api/terms)) | `api_id`/`api_hash` + sesi nomor telepon + OTP/2FA | Akses penuh DM, folder, grup, dan **semua channel yang di-subscribe** | **Terikat ketat Klausul 1.4, 1.5 (larangan AI!), 2.3, dan 3.3 (wajib sponsored msg channel)** + risiko `FLOOD_WAIT`/ban. Hindari mengirim stream MTProto ke LLM pihak ketiga! |
| **Telegram Mini Apps (TMA)** ([WebApps](https://core.telegram.org/bots/webapps)) | HMAC-verified `initData` | UI mobile penuh di dalam Telegram, `SecureStorage`, `BiometricManager`, native **TON Connect / Gram Wallet**, `openLink()`, dan **Nov 2026 In-Message TON Payment Widgets** ([The Defiant](https://thedefiant.io/news/infrastructure/telegram-adds-in-message-widgets-with-ton-payments)) | **Senjata rahasia untuk G2:** bertindak sebagai companion HP zero-friction untuk Google/Notion OAuth, pairing 6-digit, kurasi chat, dan signing Gram Wallet. |
| **Discord** ([Docs](https://docs.discord.com/developers/events/gateway)) | Bot Token + Gateway WS di backend | 50 req/s global; baca pesan server butuh `MESSAGE_CONTENT` privileged intent (gratis <100 server) | **Self-bot (otomasi akun user) dilarang keras & berujung ban** ([Support](https://support.discord.com/hc/en-us/articles/115002192352-Automated-User-Accounts-Self-Bots)). Bot tidak bisa membaca DM antar-user. |
| **Slack** ([Events API](https://docs.slack.dev/apis/events-api/)) | OAuth 2.0 + Socket Mode / Events API | Tier normal 1–100 req/menit | **GOTCHA 2025/2026:** App non-Marketplace dibatasi pada `conversations.history` hanya **1 req/menit & maks 15 pesan** ([Slack Changelog](https://docs.slack.dev/changelog/2025/05/29/rate-limit-changes-for-non-marketplace-apps)). **Solusi:** ingest real-time via Events API/Socket Mode ke cache backend atau buat sebagai Internal App. |

### 6.2 Track 02 — Crypto & DeFi
| Layanan | API Resmi & Auth | Dukungan Testnet / Safety | Rate Limit & Gotcha Kritis |
| :--- | :--- | :--- | :--- |
| **Gram Wallet (TON)** ([TON Docs](https://docs.ton.org/onboarding/wallet-apps/telegram), [WalletTg](https://docs.ton.org/contracts/standard/wallets/telegram/overview), [`@ton/mcp`](https://docs.ton.org/onboarding/ai/mcp)) | Telegram Money (`WalletTg`, non-custodial, 5 tx gasless/hari) + TON Connect + **TON Center API v3** (`X-API-Key`) | **GOTCHA:** Telegram Money (Gram Wallet) **mainnet-only**. **Solusi Hackathon:** gunakan **TON Agentic Wallet (`@ton/mcp`)** resmi (split-key: owner key di user, revocable operator key dengan spend limit) di **TON Testnet (`testnet.toncenter.com/api/v3`)** untuk demo eksekusi on-chain nyata, plus **In-Message TON Payment Widget** untuk alur mainnet non-kustodial! | TON Center tanpa key: 1 req/s (key gratis via `@toncenter`). Link TON Connect ke Telegram Money pakai encoding `<PACKED>` khusus; pemicu lewat TMA karena WebView G2 tak punya `_system` deep-link. |
| **Polymarket** ([CLOB Ref](https://polymarkets.co.il/en/api/polymarket-clob-api-reference/), [Data v2](https://polymarkets.co.il/en/api/polymarket-data-api/)) | Gamma (discovery, publik), CLOB (orderbook/harga + WS; trading L1 EIP-712 + L2 HMAC), Data API v2 (posisi, publik) | **GOTCHA: Tidak ada testnet publik di 2026.** Wajib pakai live public Gamma/CLOB orderbook + engine paper-trading backend (simulasi fill nyata terhadap kedalaman orderbook). | Cloudflare throttle: Gamma 4k/10s, CLOB 9k/10s, Data v2 800–1k/10s (v1 pensiun Okt 2026). **Geoblock ketat** (US/UK/FR close-only di CLOB internasional). Data API pakai `proxy_wallet`, bukan signing EOA. |
| **Hyperliquid** ([Docs](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api), [API Wallets](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/nonces-and-api-wallets)) | `POST /info` (publik, tanpa key), `POST /exchange` (EIP-712), WebSocket. **Fitur Unggulan: API/Agent Wallet** (`approveAgent`, bisa trade dengan **NOL izin withdraw**, maks 180 hari) | **Testnet resmi terbaik:** `https://api.hyperliquid-testnet.xyz` & [`app.hyperliquid-testnet.xyz/API`](https://app.hyperliquid-testnet.xyz/API). Order, stop-loss, cancel & PnL 100% on-chain testnet! | Weight 1.200/menit/IP (`allMids`/`l2Book`/`clearinghouseState` = weight 2). **Pitfall umum:** selalu kirim **master address** (bukan agent address) ke `/info`; nonce harus dalam rentang `(T-2h, T+1h)`. |
| **Trust Wallet** ([Builders `twak`](https://portal.trustwallet.com/), [TrustConnect](https://github.com/trustwallet/trust-connect-sdk)) | **Trust Wallet Agent Kit (`twak`)** (MCP/CLI/SDK lintas 25+ chain: harga, **token risk score**, swap quote, alert, DCA, Mode A Agent Wallet / Mode B WalletConnect) + TrustConnect SDK | Gunakan mode read-only / `--quote-only` / alert / testnet tanpa dana mainnet. | Butuh backend relay penyimpan HMAC secret `twak` dan halaman companion/QR untuk approval WalletConnect Mode B. |

### 6.3 Track 03 — Exchanges & Stocks
| Layanan | Sandbox / Demo Support | Rate Limit & Gotcha Kritis |
| :--- | :--- | :--- |
| **Bybit V5** ([Demo Docs](https://bybit-exchange.github.io/docs/v5/demo)) | **Terbaik untuk Hackathon:** `https://api-demo.bybit.com` + live market WS (`wss://stream.bybit.com`). **Tanpa KYC**, auto-saldo **50k USDT + 50k USDC + 1 BTC + 1 ETH**, top-up via API, spot/derivatif/leverage/margin/TP-SL/PnL lengkap! | 600 req/5s/IP (`403` ban 10 menit jika lewat). Write lewat REST (WS Trade belum ada di demo). |
| **OKX V5** ([Docs](https://www.okx.com/docs-v5/en/)) | **Sangat kuat:** Demo API key + header **`x-simulated-trading: 1`** di endpoint standar `www.okx.com/api/v5/...` (spot, margin, futures, options, WS against live prices). | Publik ~20 req/2s, privat ~6 req/2s. Wajib proxy backend untuk signing HMAC + CORS. |
| **Binance** ([Spot Testnet](https://developers.binance.com/en/docs/products/spot/testnet/general-info)) | Spot Testnet (`testnet.binance.vision`, login GitHub, reset bulanan) & Futures Testnet (`testnet.binancefuture.com`, akun terpisah). | 6.000 weight/menit/IP (HTTP `418` auto-ban jika spam 429). **IP cloud AS/terbatas kena HTTP `451`** → deploy backend di Singapura/Tokyo/EU. |
| **Coinbase** ([Sandbox](https://docs.cdp.coinbase.com/coinbase-app/advanced-trade-apis/sandbox)) | **Kelemahan besar:** Advanced Trade Sandbox hanya **respons statis/mock** (tanpa matching engine stateful). Kurang cocok untuk demo write dinamis. | 10.000 req/jam per key/user. |
| **Interactive Brokers** ([Web API Auth](https://www.interactivebrokers.com/docs/web-api/authentication/introduction)) | Paper Account lengkap, **tetapi friksi sangat tinggi:** OAuth 2.0 hanya untuk institusi/broker; akun ritel wajib menjalankan **Java Client Portal Gateway** lokal + login SSO manual. | 50 req/s per sesi. Hindari kecuali khusus demo saham lewat bridge pribadi. |

### 6.4 Track 04 — AI Assistants & Work
| Layanan | Auth & CORS | Limit & Gotcha Kritis |
| :--- | :--- | :--- |
| **Claude (Anthropic)** ([Docs](https://platform.claude.com/docs/en/api/overview)) | `x-api-key` di backend proxy | Messages API + SSE streaming + tool use + prompt caching. Batasi output LLM ke 2–4 baris padat untuk layar 576×288. |
| **ChatGPT (OpenAI)** ([Docs](https://developers.openai.com/api/docs)) | Bearer key di backend proxy | Responses API & Structured Outputs. **Gotcha Realtime API:** hanya menerima PCM **24 kHz** (mic G2 16 kHz harus di-upsample 1.5×). |
| **OpenRouter** ([OAuth PKCE](https://openrouter.ai/docs/guides/overview/auth/oauth)) | API key atau **OAuth PKCE headless** (user bisa set batas kredit & kadaluarsa!) | Akses 100+ model dengan failover otomatis. Simpan key user terenkripsi di backend. |
| **Notion API & MCP** ([Limits](https://developers.notion.com/reference/request-limits), [MCP](https://developers.notion.com/guides/mcp/build-mcp-client)) | Internal token atau Public OAuth 2.0 / Notion MCP | **180 req/menit (3 req/s)** di Free/Plus. **Gotcha HTTP 503:** write mungkin tetap sukses — cek `additional_data.committed_resource_id` sebelum retry agar tidak duplikat task. |
| **Google Workspace (Gmail, Calendar, Drive)** ([OAuth Policies](https://developers.google.com/identity/protocols/oauth2/policies), [Gmail Quotas](https://developers.google.com/workspace/gmail/api/reference/quota)) | OAuth 2.0 di server **eksternal** (WebView diblokir `403 disallowed_useragent`) | Gmail: 6.000 unit/user/menit. **3 hal wajib:** (1) jalankan OAuth di web eksternal / TMA + pairing code 6-digit; (2) mode Testing OAuth membatasi 100 test user & refresh token hangus 7 hari; (3) sediakan **1-click Judge Demo Mode** ber-data realistis di samping live OAuth! |

### 6.5 Perbandingan Speech-to-Text (STT) untuk Raw G2 PCM (16 kHz, s16le, Mono)
| Provider | Kecocokan dengan PCM G2 | Latensi Terukur | Biaya & Limit | Kapan Dipilih |
| :--- | :--- | :--- | :--- | :--- |
| **Deepgram Nova-3 / Flux** ([Streaming](https://developers.deepgram.com/docs/live-streaming-audio)) | **Native raw PCM via WebSocket!** (`encoding=linear16&sample_rate=16000&channels=1`) — nol transcoding | **~150–300 ms** streaming + Flux end-of-turn VAD | ~$0.0048–$0.0077/menit | **Terbaik untuk streaming live caption / perintah suara real-time** saat user berbicara. |
| **Groq Whisper Large v3 Turbo** ([Docs](https://console.groq.com/docs/speech-to-text)) | HTTP upload; cukup tambah **44-byte WAV header** (<1 ms, tanpa ffmpeg) | **216× real-time** (~200–450 ms untuk klip 3–5 detik) | **$0.04/jam** (ada free tier 20 RPM) | **Terbaik & paling simpel untuk Push-to-Talk** (tahan ring/temple → lepas → transkrip + `prompt` bias nama kontak/ticker!). |
| **OpenAI `gpt-4o-mini-transcribe`** ([Docs](https://developers.openai.com/api/docs/guides/speech-to-text)) | HTTP WAV header (Realtime butuh resample ke 24 kHz) | ~400–800 ms; WER rendah (~3.5%) | $0.003/menit | Saat akurasi kosa kata khusus (ticker/nama) lebih utama dari streaming parsial. |
| **Soniox STT v5** ([Benchmarks](https://sobes.tech/en/blog/transcription-models)) | Streaming WS (sudah teruji di komunitas G2) | ~200 ms streaming | Kompetitif/menit | Terbaik jika fokus **multibahasa / code-switching** (Inggris + Indonesia / Rusia / Arab). |

---

## 7. Rekomendasi Use Case & Matriks Evaluasi Judging

Lima konsep **"Read + Write dalam Hitungan Detik"** yang secara spesifik memanfaatkan celah kompetitor Hari ke-1, memaksimalkan bobot judging (**30% Usefulness + 25% Read & Write + 20% Tech + 15% UX + 10% Business/Safety**), dan realistis selesai dalam **7 hari (23–29 Nov 2026)**:

| # | Konsep & Deskripsi Inti | Track + Special Prize | Skor Estimasi (/100) | Kelayakan 7 Hari | Tingkat Persaingan |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **1** | **PreMeet / Brief & Act** — 1 lirikan brief pre-meeting (sintesis Calendar + Gmail + Telegram + Notion via Claude/OpenRouter) + aksi 1-tap/suara (kirim "telat 5m" ke TG/Gmail, geser jadwal +15m, tambah action item ke Notion) + mode 30s Inbox Triage. **Telegram Mini App** jadi hub OAuth & pairing 6-digit. | **Track 04 + Track 01** + Best Telegram ($1k) + Grand Prize ($2k) | **91.3** | Tinggi (5–6 hari) | **Sangat Rendah** di Track 04! |
| **2** | **GramTap** — Operator **Gram Wallet & TON Agentic Wallet (`@ton/mcp`)** hands-free. Lirik saldo Gram/USDt + request bayar dari chat Telegram; ucap *"Kirim 2 Gram ke @alice.ton"* → layar konfirmasi besar 1-tap → eksekusi on-chain nyata di **TON Testnet** (finality <1s) & dispatch **In-Message TON Payment Widget** untuk mainnet non-kustodial. | **Track 02 + Track 01** + Best Telegram ($1k) + VC Fast-Track TVM | **90.3** | Tinggi (4–5 hari) | **NOL** di Gram/TON! |
| **3** | **AgentDesk HL** — Penjaga posisi **Hyperliquid Testnet (API/Agent Wallet tanpa izin withdraw)** + sinyal channel **Telegram**. Lirik posisi/PnL/jarak likuidasi + alert alpha 2 baris → aksi 1-tap (*Trim 50%*, *SL ke BE*) atau perintah suara → order testnet sungguhan + struk balik ke Telegram. | **Track 02 + Track 01** + Best Telegram ($1k) | **88.3** | Tinggi (4–5 hari) | Sedang (track padat, tapi eksekusi testnet nyata membedakan) |
| **4** | **SessionTap** — Sesi trading aktif **Bybit Demo (`api-demo.bybit.com`) / OKX Demo** (tanpa KYC, saldo $50k virtual, harga live). Lirik ekuitas/margin ratio/3 posisi teratas → konfirmasi cepat 1-tap (*"Margin 82% — tambah $500 demo margin? Tap Ya"*, *"Tutup 50% long SOL"*) + audit log Telegram. | **Track 03** (+ opsional Track 01) | **87.8** | **Sangat Tinggi** (3–4 hari) | **Sangat Rendah** di Track 03! |
| **5** | **TrustGlance** — Copilot multi-chain berbasis **Trust Wallet Agent Kit (`twak`)** dengan **Token Risk Score** langsung di lensa (cegah honeypot/rug sebelum swap/alert) + quote/price-alert/WalletConnect via suara. | **Track 02** | **81.8** | Menengah-Tinggi (bergantung approval key portal `twak`) | **NOL** di Trust Wallet! |

**Strategi Dual-Track & Non-Stacking:**
- Meski hadiah tunai tidak bisa ditumpuk (hanya dapat 1 hadiah tertinggi), menggabungkan **Telegram (Track 01)** secara organik dengan **Track 04 (`PreMeet`)**, **Track 02 (`GramTap`)**, atau **Track 03 (`SessionTap`)** memberi **4 peluang podium sekaligus**: Grand Prize ($2.000 + 2 G2), Track Utama 1st ($1.250 + 1–2 G2), Track Kedua 1st ($1.250 + 1–2 G2), dan Best Telegram Integration ($1.000).
- **Pilihan jalur strategis berdasarkan tujuan:**
  - *Peluang menang tertinggi + daya tarik mainstream Even Realities:* **Konsep 1 (`PreMeet` — Track 04 + 01)**.
  - *Peluang VC fast-track tertinggi ke TVM Ventures + cerita ekosistem unik:* **Konsep 2 (`GramTap` — Track 02 + 01)**.
  - *Paling cepat jadi production-ready (3–4 hari) di track sepi:* **Konsep 4 (`SessionTap` — Track 03 + 01)**.

---

## 8. Checklist Kesiapan, Syarat Submit & Jebakan Diskualifikasi

### 8.1 Deliverable Wajib & Opsional di DoraHacks
- [ ] **Repositori publik GitHub/GitLab/Bitbucket** (saat ini repo `Rezacrown/G2-TVM-hackathon` berstatus **PRIVATE** — **WAJIB diubah ke PUBLIC sebelum submit!**).
- [ ] **`README.md` lengkap:** cara setup & jalankan lokal/simulator, arsitektur, serta bagian eksplisit **"Pre-existing Code & Open-Source Libraries"** (nyatakan apa yang sudah ada sebelum 23 Nov 2026).
- [ ] **Video demo ≤ 3 menit:** dijalankan di Even Hub Simulator atau G2 fisik; tunjukkan alur *Read → Voice/Tap Write → Perubahan State Nyata* di 30 detik pertama!
- [ ] **Deskripsi singkat DoraHacks:** masalah, target pengguna, cara kerja, dan track yang dipilih (1 atau 2 track).
- [ ] *(Opsional tapi sangat disarankan)* **File `.ehpk` tervalidasi** hasil `evenhub pack app.json dist --sdk-ver 0.0.16 -o app.ehpk`.
- [ ] *(Opsional tapi bernilai plus di mata juri)* **Hingga 5 API feature requests konkret** dari pengalaman integrasi nyata (misal: Even Hub `_system` deep-link / OAuth helper, switch testnet di Telegram Money, sandbox publik Polymarket, paritas Slack history untuk personal assistant, background alert badge Even Hub).

### 8.2 Checklist Kepatuhan & Jebakan Diskualifikasi
- [ ] **Submit minimal 2 jam sebelum deadline:** sebelum **29 Nov 2026, 21:59 GMT+4** (**30 Nov, 00:59 WIB**).
- [ ] **Money Safety:** 100% testnet / demo / paper / read-only; nol kustodi dana user; disclaimer bukan nasihat finansial.
- [ ] **Keamanan Secret:** Nol API key / private key di git history, frontend bundle, maupun `.ehpk`. Gunakan `.env.example` + backend proxy.
- [ ] **Privasi & ToS:** Gunakan akun tes / chat dummy berizin saat merekam demo video — jangan bocorkan pesan pribadi orang lain.
- [ ] **Kepatuhan QA Even Hub:**
  - `name` di `app.json` ≤ 20 karakter & **tanpa kata `"Even"`**.
  - Double-tap di halaman root memanggil `bridge.shutDownPageContainer(1)`.
  - Tidak pernah menampilkan layar hitam kosong saat pertama kali dibuka (tampilkan instruksi pairing).
  - Domain backend di-whitelist di `app.json` **dan** merespons header CORS lengkap.
  - Sediakan **1-click Judge Demo Mode** agar juri bisa menguji alur penuh dalam 60 detik tanpa hambatan OAuth Testing-mode atau pembuatan kunci privat.
- [ ] **Community Partner Award:** Jika ikut lewat komunitas (min. 3 submission valid), pastikan seluruh anggota mengisi nama komunitas yang sama persis di form registrasi.

### 8.3 Kesiapan Teknis Lingkungan Kita Saat Ini
- **Sudah siap di VM:** Node v22, npm, `gh` CLI (login `Rezacrown`), `@evenrealities/evenhub-cli@0.2.0`, `@evenrealities/evenhub-simulator@0.9.5`, `xvfb-run`, dan konfigurasi Matt Pocock workflow (`AGENTS.md`, `docs/agents/*`).
- **Yang perlu disiapkan saat mulai implementasi:**
  1. *(Opsional untuk headless visual test di VM)* `sudo apt-get update && sudo apt-get install -y libwebkit2gtk-4.1-0`.
  2. Akun/kunci backend sesuai konsep terpilih (contoh: Groq/Deepgram STT key, OpenRouter/Claude key, BotFather Telegram token, TON Center testnet key / Bybit Demo key / Hyperliquid Testnet agent key / Google Cloud OAuth + Notion token).
  3. Hosting backend HTTPS ber-CORS (misal Cloudflare Workers / Fly.io / Railway / Render) agar `.ehpk` bisa berjalan dari mana saja, bukan hanya `localhost`.
  4. Pengubahan visibilitas repo `Rezacrown/G2-TVM-hackathon` dari `PRIVATE` → `PUBLIC` menjelang submit.

---

## 9. Indeks Sumber Primer

- **Hackathon & DoraHacks:** [Detail](https://dorahacks.io/hackathon/even-realities/detail) · [Tracks](https://dorahacks.io/hackathon/even-realities/tracks) · [Builds](https://dorahacks.io/hackathon/even-realities/build) · [Q&A](https://dorahacks.io/hackathon/even-realities/qa) · [Organizer Profile](https://dorahacks.io/org/16330) · [Luma Dubai Crypto](https://luma.com/discover/dubai/crypto)
- **Organizers:** [TVM Ventures](https://tvm.ventures/) · [TVM Ventures + Trail of Bits PR](https://www.tvm.ventures/press/tvm-ventures-partners-with-trail-of-bits-to-deliver-ecosystem-wide-security-services-and-defi-standards-in-ton-5yqqb) · [The Block ($100M Fund)](https://www.theblock.co/news/deals/2025-02-03-ton-foundation-steve-yun-tvm-ventures-338477) · [Toncoin → Gram Rebrand PR](https://www.globenewswire.com/news-release/2026/06/15/3312131/0/en/ton-strategy-company-highlights-toncoin-rebrand-to-gram-as-ton-ecosystem-advances-telegram-native-currency-identity.html) · [Daos Hub](https://daoshub.xyz/) · [Even Realities G2](https://www.evenrealities.com/smart-glasses) · [Even Realities R1](https://www.evenrealities.com/smart-ring) · [UC Today ($1B Valuation)](https://uctoday.com/even-realities-1b-valuation-enterprise-smart-glasses)
- **Even Hub SDK, Hardware & Tooling:** [Overview](https://hub.evenrealities.com/docs/get-started/overview) · [Architecture](https://hub.evenrealities.com/docs/get-started/architecture) · [Device APIs](https://hub.evenrealities.com/docs/build/device-apis) · [Design Guidelines](https://hub.evenrealities.com/docs/build/design-guidelines) · [Contextual Menu](https://hub.evenrealities.com/docs/build/contextual-menu) · [Background Lifecycle](https://hub.evenrealities.com/docs/build/background-lifecycle) · [Simulator](https://hub.evenrealities.com/docs/test/simulator) · [Packaging](https://hub.evenrealities.com/docs/ship/packaging) · [App Submission QA](https://hub.evenrealities.com/docs/ship/app-submission) · [FAQ](https://hub.evenrealities.com/docs/reference/faq) · [Enterprise Protocol](https://hub.evenrealities.com/docs/enterprise/evenhub) · [G2 Specs](https://support.evenrealities.com/hc/en-us/articles/13499229138959-Specifications) · [R1 Specs](https://support.evenrealities.com/hc/en-us/articles/13500531254159-Specs) · [`evenhub-templates`](https://github.com/even-realities/evenhub-templates) · [`everything-evenhub`](https://github.com/even-realities/everything-evenhub) · [Issue #47 (`shadow-timers`)](https://github.com/even-realities/everything-evenhub/issues/47) · [`@evenrealities/even_hub_sdk@0.0.16`](https://www.npmjs.com/package/@evenrealities/even_hub_sdk) · [`@evenrealities/pretext@0.1.4`](https://www.npmjs.com/package/@evenrealities/pretext)
- **Ekosistem & Kompetitor:** [Hinty Catalog Audit (Nov 2026)](https://www.hinty.eu/blog/even-hub-apps) · [Constella Best G2 Apps (Nov 2026)](https://www.constella.app/blog/best-even-g2-apps) · [`awesome-even-realities-g2`](https://github.com/pangoleen/awesome-even-realities-g2) · [Even AI Built-in Docs](https://support.evenrealities.com/hc/en-us/articles/14274515708559-Even-AI)
- **Track APIs & STT:** [Telegram Bot API](https://core.telegram.org/bots/api) · [Telegram Mini Apps](https://core.telegram.org/bots/webapps) · [MTProto](https://core.telegram.org/mtproto) · [Discord Gateway](https://docs.discord.com/developers/events/gateway) · [Slack Rate Limit Changelog](https://docs.slack.dev/changelog/2025/05/29/rate-limit-changes-for-non-marketplace-apps) · [Telegram Money / Gram Wallet](https://docs.ton.org/onboarding/wallet-apps/telegram) · [TON AgentKit `@ton/mcp`](https://docs.ton.org/onboarding/ai/mcp) · [TON Center v3](https://docs.ton.org/api/v3/overview) · [Telegram In-Message TON Widgets](https://thedefiant.io/news/infrastructure/telegram-adds-in-message-widgets-with-ton-payments) · [Polymarket CLOB](https://polymarkets.co.il/en/api/polymarket-clob-api-reference/) · [Hyperliquid API & Agent Wallets](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/nonces-and-api-wallets) · [Trust Wallet Builders (`twak`)](https://portal.trustwallet.com/) · [Bybit V5 Demo](https://bybit-exchange.github.io/docs/v5/demo) · [OKX V5 Docs](https://www.okx.com/docs-v5/en/) · [Binance Spot Testnet](https://developers.binance.com/en/docs/products/spot/testnet/general-info) · [Coinbase Sandbox](https://docs.cdp.coinbase.com/coinbase-app/advanced-trade-apis/sandbox) · [IBKR Web API](https://www.interactivebrokers.com/docs/web-api/authentication/introduction) · [Claude API](https://platform.claude.com/docs/en/api/overview) · [OpenAI API](https://developers.openai.com/api/docs) · [OpenRouter OAuth PKCE](https://openrouter.ai/docs/guides/overview/auth/oauth) · [Notion Limits](https://developers.notion.com/reference/request-limits) · [Google OAuth WebView Policy](https://developers.google.com/identity/protocols/oauth2/policies) · [Deepgram Streaming](https://developers.deepgram.com/docs/live-streaming-audio) · [Groq STT](https://console.groq.com/docs/speech-to-text)
