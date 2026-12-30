# MikroTik Controller

Dashboard manajemen armada Access Point MikroTik untuk NOC rumah sakit / kampus.
Semua komunikasi ke router lewat **native RouterOS API socket port 8728** — tanpa
REST API router, tanpa SSH, tanpa Telnet.

![stack](https://img.shields.io/badge/backend-FastAPI%20%2B%20Python%203.14-009688)
![stack](https://img.shields.io/badge/frontend-React%2019%20%2B%20TypeScript-3178c6)
![stack](https://img.shields.io/badge/ui-Tailwind%20%2B%20Vite-38bdf8)
![offline](https://img.shields.io/badge/asset-zero%20CDN-success)

---

## Tampilan Dashboard & Web Preview (UI Asli · Data Disensor)

Tangkapan layar di bawah diambil langsung dari tampilan dashboard asli dengan seluruh nama instansi, IP, MAC, SSID, dan identitas bot disensor otomatis menggunakan data contoh. Versi simulasi interaktif offline juga tersedia di [`docs/preview.html`](docs/preview.html).

### 1. Dashboard Daftar Access Point & Tren Klien Harian
![Dashboard Daftar AP](docs/screenshots/01-dashboard-ap.png)

### 2. Pelacak Klien Wi-Fi (IP / MAC) & Pantauan Telegram
![Pelacak Klien Wi-Fi](docs/screenshots/02-pelacak-klien.png)

### 3. Jejak Kronologis Perpindahan AP (Roaming Trail)
![Jejak Roaming Klien](docs/screenshots/03-jejak-roaming.png)

### 4. Asisten AI (Antigravity / Claude Code), Memori Permanen & Persetujuan Push
![Asisten AI dan Persetujuan Push](docs/screenshots/04-asisten-ai.png)

### 5. Pengaturan Bot Telegram 2-Arah (`/cari`, `/track`, `/scan`, `/setpass`)
![Pengaturan Bot Telegram 2-Arah](docs/screenshots/05-bot-telegram.png)

---

## Fitur

### Monitoring, Telemetri & Manajemen Armada
- **Probe armada paralel** — 80+ AP diprobe serentak (30 worker, timeout 1.8 s) dan membaca data nyata dari `/system/resource` (`cpu-load`, `board-name`, `version`, `uptime`) sekaligus **jumlah klien Wi-Fi live** dari `/interface/wireless/registration-table` (dengan fallback `/interface/wifi/registration-table`).
- **Layout Hairline & Tampilan Grid / Tabel Padat** — Telemetry Strip terpadu (`divide-x`), Direktori Perangkat menyatu tanpa kotak-dalam-kotak, aksesibilitas keyboard (`:focus-visible`), `prefers-reduced-motion`, dan preferensi tampilan tersimpan lokal.
- **Pop-Up Loading Anti-Close (`ActionProgressModal`)** — setiap operasi **tambah / hapus** (Router, SSID/Virtual AP, Security Profile, Denah/Pin AP, dan Fleet Wi-Fi Sync) menampilkan pop-up loading yang tidak bisa ditutup manual, otomatis tertutup saat berhasil, dan menampilkan detail pesan error jika gagal.
- **Filter & Pengurutan Cepat** — filter **Semua / Online / High CPU / 0 Klien / Offline**, filter ruangan/grup, serta pengurutan **Bermasalah dulu**, **Klien terbanyak**, **Klien tersedikit (0 dulu)**, **CPU tertinggi**, **Nama A-Z**, dan **IP Address**.
- **Riwayat SQLite** — `noc_history.db` menyimpan `alert_history`, `fleet_telemetry`, `rf_samples`, dan `rf_scan_history` (7 hari) sehingga tren CPU, uptime, kualitas sinyal, dan riwayat scan tetap ada setelah restart.
- **Alert Telegram** — notifikasi down / recovery / CPU tinggi / RF conflict, dengan bot token yang **tidak pernah dikirim ke browser** (hanya versi masked).

### Fleet Wi-Fi Sync (Sinkronisasi SSID & Password Massal)
- **Scan SSID Armada** — memindai paralel seluruh SSID aktif di semua AP lengkap dengan jumlah AP, band, dan profil keamanan.
- **3 Mode Aksi Massal** — **Ganti Password Wi-Fi** (rotasi WPA2-PSK), **Tambah SSID Baru** (Virtual AP 2.4/5 GHz, Open/WPA2-PSK, Hide SSID, VLAN tagging, otomatis masuk bridge), dan **Ganti Nama SSID**.
- **Proteksi Shared Profile** — jika SSID memakai profil `default` atau berbagi profil dengan SSID lain, backend otomatis membuat profil khusus (`sec-<ssid>`) agar SSID lain tidak ikut berubah.
- **Mode Preview (Dry-Run)** — simulasi hasil per AP sebelum menulis ke router, dengan isolasi error per perangkat.

### AI NOC Chatbot & Asisten Troubleshooting
- **Chatbot NOC Berkonteks Telemetri Live** (`POST /api/ai/chat`) — terhubung ke **OmniRoute** / endpoint OpenAI-compatible dengan pilihan model langsung dari UI (`GET /api/ai/models`).
- **Konteks Router Real-Time** — setiap pertanyaan otomatis dilengkapi data live router terpilih: CPU load, free RAM, free flash NAND storage, konfigurasi radio wireless (SSID, band, frekuensi, channel width), jumlah klien & klien sinyal lemah (`< -75 dBm`), status service (`telnet`/`ftp`), dan status FastTrack firewall.
- **Rekomendasi Praktis + Sintaks CLI** — membantu analisis masalah jaringan rumah sakit secara cepat dalam bahasa Indonesia lengkap dengan perintah CLI MikroTik yang siap pakai.
- **AI Diagnose & ML Anomaly** — pemindaian masalah otomatis + aksi perbaikan cepat (`/api/ai/diagnose`, `/api/ai/apply`) serta deteksi anomali berbasis `scikit-learn` (`/api/ai/ml/anomaly`).

### AI Optimize & Auto-RRM (OmniRoute + DCA / TPC)
- **Pemilih AP Target & Penguncian AP** (`device_ids`) — pilih seluruh armada atau hanya AP tertentu (baik dari modal AI Optimize maupun langsung dari checkbox bulk bar Armada); AP yang tidak dipilih **dikunci penuh** (tidak di-scan dan tidak mungkin tertimpa) agar hasil optimasi yang sudah bagus tetap aman.
- **Pemilih Model OmniRoute Live** (`omniroute_model`) — seluruh model aktif dari server OmniRoute (`GET /api/ai/models`) dapat dicari dan dipilih langsung di modal AI Optimize, dikelompokkan per provider, dan tersimpan di `localStorage`.
- **Compare Engine (`rrm_engine.py` vs OmniRoute AI)** — membandingkan skor biaya interferensi (mW) dan otomatis menolak rencana LLM jika lebih buruk dari kalkulasi matematis lokal; dilengkapi auto-narrow 5 GHz padat (`80 MHz → 20 MHz`), DFS off by default, dan roam kick `-75 dBm`.
- **Validasi Regulatory Domain & Auto-Fallback** — setiap kandidat frekuensi diverifikasi terhadap `supported_freqs` per AP; jika router menolak frekuensi (`bad band or frequency`), sistem otomatis fallback ke channel valid terdekat dari router.
- **Safety Guard & Rollback Multi-AP** — push sekuensial per AP dengan toleransi *cross-AP roaming* normal, auto-rollback jika radio blackout, serta lanjut ke AP berikutnya agar 1 AP bermasalah tidak menghentikan seluruh armada.

### Estimasi Jarak & Tetangga RF Antar-AP (`Jarak AP`)
- **Deteksi Otomatis dari Sinyal RF** (`GET /api/fleet/rf-distances`) — menghitung estimasi jarak indoor antar-AP (`~meter`) dari riwayat scan RF (`rf_scan_history`) + peta BSSID armada tanpa perlu input koordinat denah.
- **Kalibrasi Redaman Gedung** — memakai model *Log-Distance Path Loss* dengan 3 profil lingkungan: **Koridor Terbuka (`n=2.4`)**, **Gedung RS Bertembok (`n=3.0`)**, dan **Tembok Beton Tebal (`n=3.5`)**.
- **Analisis Kedekatan & Konflik** — menandai pasangan **Terlalu Dekat (`< 7 m`)**, **Ideal (`7–18 m`)**, **Jauh (`> 18 m`)**, deteksi link 2 arah (`↔`), dan konflik **Co-Channel**, tersedia dalam tampilan **Pasangan AP** dan **Per AP (Tetangga Terdekat)**, plus tombol **Scan 1 AP** on-demand (`POST /api/fleet/rf-distances/scan`).

### Diagnostik Wi-Fi Armada
- **Link Quality (`100 - CCQ`)** — mendukung mode **Semua AP (Armada)** maupun per-AP dengan filter band (`2.4 GHz`, `5 GHz`, `Semua`) dan daftar klien dengan tekanan link tertinggi.
- **AP Deployment Density** — visualisasi distribusi rata-rata sinyal klien (RSSI) seluruh AP lengkap dengan filter zona (**Baik ≥ -65 dBm**, **Sedang -65…-75 dBm**, **Lemah < -75 dBm**), pencarian AP, dan daftar 3 kolom.

### Asisten AI Audit Semua AP, Memori Permanen & Persetujuan Push
- **Audit Paralel Seluruh AP** (`POST /api/ai/fleet-audit/scan`) — memeriksa SSID standar, konsistensi password (via hash pendek tanpa pernah mengirim sandi mentah ke LLM), VLAN, status radio, bridge port, dan service tidak aman (`telnet`/`ftp`).
- **Chat AI Multi-Engine (Antigravity CLI, Claude Code CLI & OpenAI-compatible)** (`POST /api/ai/fleet-chat`) — riwayat sesi tersimpan permanen di SQLite (`ai_chat_sessions`, `ai_chat_messages`) lengkap dengan **Memori Permanen AI** (`ai_memories`) agar aturan khusus tidak perlu diulang.
- **Push Konfigurasi dengan Persetujuan User** (`POST /api/ai/fleet-actions/execute`) — AI hanya bisa mengusulkan aksi aman (whitelist 10 aksi), mendukung **Simulasi (Dry-Run)**, wajib klik persetujuan eksplisit (`approved=true`), dan otomatis melakukan re-audit setelah push.

### Bot Telegram 2-Arah & Pelacak Klien Wi-Fi Real-Time (IP / MAC)
- **Cari Klien Fleksibel via IP & MAC** — mendukung IPv4 penuh/parsial dan MAC format apa pun (`AA:BB:CC:DD:EE:FF`, `aa-bb-cc-dd-ee-ff`, `aabb.ccdd.eeff`, `aabbccddeeff`, atau sebagian oktet) dengan fallback scan live AP bila klien baru konek.
- **Track Real-Time ke Telegram (`/track`)** — otomatis mengirim notifikasi Telegram setiap kali perangkat yang dipantau **pindah AP (roaming)**, **putus (offline)**, **konek kembali (online)**, atau **sinyal melemah (`≤ -78 dBm`)**.
- **Config AP Langsung dari Telegram** — perintah `/status`, `/scan`, `/ssids`, `/ap`, `/cari`, `/track`, `/tracked`, `/untrack`, `/setpass`, `/rename`, `/addssid`, `/delssid`, `/reboot`, `/memori`, `/ingat`, `/reset` — seluruh aksi perubahan memakai tombol konfirmasi 2-tahap dan whitelist Chat ID admin.

### Pelacak Klien & Roaming
- Pencarian klien real-time lintas seluruh AP berdasarkan IP, MAC (format fleksibel), vendor OUI, atau nama perangkat kustom, lengkap dengan riwayat perpindahan AP (*roaming*) dan tombol **Track / Dipantau Telegram** di Web UI.

### Wireless, RF & Denah
- Kelola SSID & Virtual AP per router: tambah, edit, hapus, enable/disable, kick client, VLAN tagging, dan security profile.
- **Daftar channel real dari router** — dibaca via `/interface/wireless/info/country-info` sehingga dropdown hanya menampilkan frekuensi yang valid untuk regulatory domain perangkat (mis. `country=indonesia` → Ch 149/153/157/161/165 untuk 5 GHz).
- **Scan spektrum RF** dengan skor kualitas per channel, fallback otomatis ke `frequency-monitor`, serta **Deteksi Rogue AP / Evil Twin**.
- **Denah & heatmap interaktif** — penempatan AP per lantai, radius coverage, dan sinkronisasi channel langsung ke hardware dari popover marker.

### Utilitas NOC Lainnya
- Web terminal, ping diagnostik, firewall/NAT viewer, router logs, ARP/network, backup/export konfigurasi, dan **Batch Script** lintas perangkat terpilih.

---

## Stack

| Lapisan | Teknologi |
|---|---|
| Backend | Python 3.14, FastAPI, Uvicorn, `routeros-api`, `scikit-learn`, `numpy`, SQLite |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 3, lucide-react |
| Aset | Font Inter & JetBrains Mono + ikon di-bundle lokal — **nol CDN**, aman untuk jaringan tertutup |

---

## Instalasi

### 1. Backend

```bash
git clone https://github.com/Lumineare/mikrotik-noc-controller.git
cd mikrotik-noc-controller

python -m venv .venv
# Windows: .venv\Scripts\activate
source .venv/bin/activate

pip install -r requirements.txt
```

### 2. Konfigurasi

Salin file contoh lalu sesuaikan:

```bash
cp .env.example .env
cp devices.example.json devices.json
cp floors.example.json floors.json
```

`.env`

```ini
MT_HOST=192.168.88.1
MT_USER=API
MT_PASS=
MT_PORT=8728
NOC_ADMIN_USER=admin
NOC_ADMIN_PASS=admin123
OMNIROUTE_BASE_URL=https://api.example.com/v1
OMNIROUTE_API_KEY=
```

`devices.json` — daftar AP yang dikelola:

```json
[
  {
    "id": "ap-lobby",
    "name": "AP-LOBBY (cAP ac)",
    "host": "192.168.88.11",
    "port": 8728,
    "user": "API",
    "pass": "your-router-api-password",
    "group": "Lantai 1",
    "is_default": true
  }
]
```

### 3. Frontend

```bash
cd frontend
npm install
npm run build      # hasil ke frontend/dist, disajikan otomatis oleh FastAPI
```

### 4. Verifikasi & Jalankan

```bash
python selfcheck.py
python app.py
# atau: start.bat  (Windows)
```

Buka `http://127.0.0.1:8090`

---

## Panduan Menambahkan AI Antigravity (`agy`) & Claude Code (`claude`)

Backend di `app.py` sudah terintegrasi langsung dengan **Antigravity CLI (`agy/`)** dan **Claude Code CLI (`claude-code/`)** secara lokal (tanpa perlu proxy API tambahan), serta tetap mendukung endpoint OpenAI-compatible/OmniRoute.

### A. Menambahkan AI Antigravity (`agy`)

1. **Install Antigravity CLI (`agy`)**
   - Install aplikasi/CLI **Google Antigravity** sehingga `agy` tersedia di `PATH` atau di lokasi default Windows:
     `%USERPROFILE%\AppData\Local\agy\bin\agy.exe`
   - Verifikasi di terminal:
     ```powershell
     agy --version
     ```
   - *(Opsional)* Jika lokasi binary berbeda, set variabel `AGY_BIN` di file `.env` mengarah ke path lengkap `agy.exe`.

2. **Login & Cek Daftar Model**
   - Login ke akun Google Anda melalui aplikasi/CLI Antigravity, lalu cek model yang tersedia:
     ```powershell
     agy models
     ```
   - Contoh output model yang tersedia: `gemini-4-neon-high`, `gemini-4-carbon-low`, `gemini-4-hydrogen-high`, dll.

3. **Aktifkan Model Antigravity di Controller**
   - **Lewat Web UI:** buka menu **Asisten AI** → pilih dropdown model → pilih preset **Antigravity · ...** (`agy/gemini-4-neon-high`, dll).
   - **Sebagai default permanen (Web & Bot Telegram):** buat/edit file `ai_config.json` (gitignored):
     ```json
     {
       "model": "agy/gemini-4-neon-high",
       "temperature": 0.4,
       "max_tokens": 750
     }
     ```
   - Backend memanggil `agy` via `--input-format stream-json --output-format stream-json` lewat `stdin` sehingga prompt audit puluhan AP tidak terpotong oleh batas panjang argumen Windows.

### B. Menambahkan AI Claude Code (`claude`)

1. **Install Claude Code CLI**
   Pilih salah satu cara resmi:
   - **Windows PowerShell (native installer — disarankan):**
     ```powershell
     irm https://claude.ai/install.ps1 | iex
     ```
   - **Atau via npm (butuh Node.js):**
     ```powershell
     npm install -g @anthropic-ai/claude-code
     ```
   - *(Catatan: jika Claude Desktop sudah terpasang, binary di `%LOCALAPPDATA%\Claude-Data\*\claude-code\*\claude.exe` juga otomatis terdeteksi. Anda juga bisa set `CLAUDE_BIN` di `.env`.)*

2. **Login Akun Claude**
   ```powershell
   claude --version
   claude auth login
   ```
   Ikuti autentikasi di browser, lalu pastikan status login aktif:
   ```powershell
   claude auth status
   ```
   Pastikan muncul `"loggedIn": true`.

3. **Aktifkan Model Claude Code di Controller**
   - **Lewat Web UI:** buka **Asisten AI** → dropdown model → pilih **Claude Code · Opus 5.6** (`claude-code/claude-opus-5-6`) atau **Claude Code · Opus 5.6 (High)** (`claude-code/claude-opus-5-6-high`).
   - **Sebagai default permanen:** edit `ai_config.json` dengan prefix `claude-code/`:
     ```json
     {
       "model": "claude-code/claude-opus-5-6-high",
       "temperature": 0.4,
       "max_tokens": 750
     }
     ```
   - Mendukung suffix effort `-low`, `-medium`, `-high`, `-max` (misalnya `claude-code/sonnet-high` atau `claude-code/opus-high`).

### C. Verifikasi di Server

1. Restart `app.py` / `start.bat` setelah instalasi CLI agar `PATH` terbaru terbaca.
2. Cek endpoint `/api/ai/models`:
   ```powershell
   Invoke-RestMethod http://127.0.0.1:8090/api/ai/models | ConvertTo-Json -Depth 4
   ```
   Pastikan indikator berikut bernilai `true`:
   - `antigravity_cli_available: true`
   - `claude_code_cli_available: true`
   - `claude_code_logged_in: true`
3. **Troubleshooting cepat:**
   - Jalankan `claude auth login` dan `app.py` menggunakan **akun user Windows yang sama** agar kredensial lokal terbaca.
   - Jika binary tidak terdeteksi otomatis, set `AGY_BIN` atau `CLAUDE_BIN` di file `.env`.

---

## Panduan Bot Telegram 2-Arah & Pelacak Klien (IP / MAC)

1. Buat bot baru lewat `@BotFather` di Telegram dan salin **HTTP API Token**.
2. Buka dashboard web → **Pengaturan Telegram**, masukkan **Bot Token**, klik **Cari Chat ID Otomatis** (kirim `/start` dulu ke bot Anda), lalu aktifkan toggle **Kontrol & Config via Bot Telegram (2-Arah + AI)**.
3. Daftar perintah bot yang langsung siap dipakai:

| Perintah | Fungsi |
|---|---|
| `/cari <ip \| mac \| nama>` | Cari klien Wi-Fi (bisa langsung kirim IP atau MAC di chat tanpa slash) |
| `/track <ip \| mac>` | Tampilkan posisi + riwayat roaming & aktifkan alert real-time saat pindah AP / offline / sinyal lemah |
| `/tracked` | Lihat daftar klien yang sedang dipantau |
| `/untrack <ip \| mac \| all>` | Hentikan pemantauan 1 klien atau semua |
| `/status`, `/scan`, `/ssids`, `/ap <nama>` | Monitoring & audit semua AP (SSID, password, VLAN, radio) |
| `/setpass`, `/rename`, `/addssid`, `/delssid`, `/reboot` | Config AP cepat dengan tombol simulasi & persetujuan 2-tahap |
| `/memori`, `/ingat <aturan>`, `/reset` | Kelola Memori Permanen AI & mulai sesi chat baru |

---

## Persiapan di sisi RouterOS

Aktifkan service API dan buat user khusus (jangan pakai `admin`):

```routeros
/ip service enable api
/user group add name=noc policy=api,read,write,policy,test,winbox
/user add name=API group=noc password=KataSandiKuat
```

Pastikan radio memakai regulatory domain yang benar agar daftar channel sesuai
izin frekuensi setempat:

```routeros
/interface wireless set wlan2 country=indonesia frequency-mode=regulatory-domain
```

Cek channel yang didukung:

```routeros
/interface wireless info country-info country=indonesia
```

---

## Struktur Proyek

```
.
├── app.py                     # FastAPI: seluruh endpoint, RRM/OmniRoute, Fleet Wi-Fi Sync & RouterOS
├── mt_client.py               # Helper koneksi RouterOS API
├── selfcheck.py               # Verifikasi cepat integritas backend & modul
├── requirements.txt
├── .env.example               # template kredensial & profil NOC
├── devices.example.json       # template daftar perangkat
├── floors.example.json        # template denah & penempatan AP
├── templates/index.html       # UI legacy (single-file)
├── uploads/                   # blueprint denah (SVG)
└── frontend/
    └── src/
        ├── api/client.ts      # typed API client
        ├── components/        # FleetView, DeviceCard, FleetWifiSyncModal, FleetRfDistanceModal, ActionProgressModal, WifiDiagnostics, tabs/, map/
        └── types/index.ts
```

### Endpoint Penting

| Method | Path | Fungsi |
|---|---|---|
| GET | `/health` | Status backend & perangkat default |
| POST | `/api/auth/login` | Login dashboard (kredensial dari `.env`) |
| GET | `/api/fleet` | Status armada, CPU, uptime & jumlah klien Wi-Fi live |
| POST | `/api/fleet/probe` | Paksa probe ulang seluruh armada paralel |
| GET | `/api/fleet/wifi/ssids` | Pindai paralel seluruh SSID aktif lintas armada |
| POST | `/api/fleet/wifi/sync` | Rotasi password, tambah SSID, atau rename SSID massal (+ `dry_run`) |
| GET | `/api/fleet/rf-distances` | Estimasi jarak & daftar tetangga RF antar-AP (Log-Distance Path Loss) |
| POST | `/api/fleet/rf-distances/scan` | Scan RF on-demand untuk 1–12 AP terpilih agar jarak tetangga terbarui |
| GET | `/api/wifi/diagnostics` | Link Quality (`100 - CCQ`) & AP Deployment Density (`device=all` atau per-AP) |
| POST | `/api/ai/chat` | Chatbot AI dengan konteks telemetri live 1 router |
| POST | `/api/ai/fleet-audit/scan` | Audit paralel semua AP (SSID, password hash, VLAN, radio, service) |
| POST | `/api/ai/fleet-chat` | Chat AI lintas semua AP (Antigravity / Claude Code / OmniRoute) + Memori Permanen |
| POST | `/api/ai/fleet-actions/execute` | Simulasi (`dry_run`) atau push usulan aksi AI (wajib `approved=true`) |
| GET / POST / DELETE | `/api/ai/memories` | Kelola Memori Permanen AI (SQLite) |
| GET | `/api/clients/search` | Pencarian cepat klien Wi-Fi via IP atau MAC (format fleksibel) |
| GET / POST / DELETE | `/api/clients/watch` | Kelola daftar pantauan real-time klien ke Telegram |
| GET | `/api/ai/diagnose` | Diagnosa otomatis kesehatan & keamanan router |
| GET | `/api/ai/models` | Daftar model tersedia (Antigravity CLI, Claude Code CLI & OmniRoute) |
| POST | `/api/optimize/start` | Jalankan AI Optimize / Auto-RRM (dukung `device_ids` & `omniroute_model`) |
| GET | `/api/wireless/interfaces` | Daftar SSID / virtual AP per router |
| GET | `/api/wireless/supported-channels` | Channel valid menurut regulatory domain router |
| POST | `/api/wireless/interfaces/update` | Simpan konfigurasi wireless |
| GET | `/api/rf/scan` | Scan spektrum + skor channel + deteksi rogue |
| GET | `/api/map/floors` | Denah & penempatan AP |
| POST | `/api/map/sync-hardware` | Push channel dari denah ke router |
| GET | `/api/telegram/history` | Riwayat alert (SQLite) |

---

## Keamanan

- `.env`, `devices.json`, `floors.json`, `telegram_config.json`, `ai_config.json`,
  dan `noc_history.db` **tidak** ikut di-commit (lihat `.gitignore`).
- Bot token Telegram disimpan hanya di server; API mengembalikan versi masked
  (`bot_token: ""`, `bot_token_masked`, `has_token`) sehingga tidak pernah masuk
  ke DOM browser.
- Sandi router disimpan di `devices.json` lokal — jangan commit file tersebut.
- Repo ini memakai IP & nama contoh (`192.168.88.x`); ganti dengan topologi Anda.

---

## Lisensi

MIT
