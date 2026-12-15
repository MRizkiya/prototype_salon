# Smart Financial & Operational Dashboard — Salon Sri Ratu

Prototype Decision Support System (DSS) untuk analitika keuangan dan operasional UMKM **Salon Sri Ratu (Rantau, Kab. Tapin)**. Proyek mata kuliah DSSB.

Data awal: **Januari – Agustus 2026** (242 hari rekap, 595 baris transaksi buku kas). Data baru diisi pemilik lewat menu **Input Data** dan disimpan di MySQL.

---

## Fitur

1. **Dashboard**
   - Kartu KPI: omzet kotor, beban operasional (OPEX), laba bersih.
   - **Forecast Omzet Mingguan**: prediksi total omzet minggu berjalan / minggu setelah data terakhir, dengan rentang 80% dan pilihan rencana 5/6/7 hari buka. Dihitung ulang otomatis setiap ada data baru. Minggu saat salon tutup tidak dihitung.
   - Grafik keuangan bulanan / harian, tabel trafik harian (status Normal/Low/High dihitung dari data), dan operasional karyawan (off/izin).
   - Filter periode per bulan (dibentuk otomatis dari data, termasuk bulan/tahun baru).
2. **Table**: penjelajah seluruh transaksi buku kas, dengan pencarian dan filter kelompok arus kas.
3. **Input Data**: form rekap harian (tanggal, status, omzet, pengeluaran/setoran, saldo laci, karyawan off/izin). Data yang sudah ada bisa diubah atau dihapus.

---

## Cara Menjalankan (XAMPP)

Kebutuhan: XAMPP (Apache + MySQL/MariaDB + PHP 8).

1. Buka **XAMPP Control Panel**, klik **Start** pada **Apache** dan **MySQL**.
2. Buat database (sekali saja). Pilih salah satu:
   - **phpMyAdmin** (`http://localhost/phpmyadmin`) → tab **Import** → impor `db/schema.sql`, lalu impor `db/seed.sql`.
   - Terminal:
     ```bash
     C:\xampp\mysql\bin\mysql.exe -u root < db\schema.sql
     C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 salon_sri_ratu < db\seed.sql
     ```
   > `db/schema.sql` menghapus dan membuat ulang tabel. Jangan dijalankan lagi setelah ada data baru, kecuali memang ingin kembali ke data Jan–Agu 2026.
3. Hubungkan folder proyek ke `htdocs` (sekali saja). Folder proyek tidak perlu dipindah. Jalankan di PowerShell:
   ```powershell
   New-Item -ItemType Junction -Path "C:\xampp\htdocs\salon" -Target "<lokasi folder prototype_salon>"
   ```
4. Buka **http://localhost/salon/**.

**Alternatif tanpa Apache:** cukup nyalakan **MySQL** di XAMPP, lalu jalankan `npm run dev` (memakai PHP bawaan XAMPP, `C:\xampp\php\php.exe -S localhost:8085`) dan buka **http://localhost:8085/**. Langkah 3 tidak diperlukan untuk cara ini.

Jika `index.html` dibuka langsung (klik ganda), dashboard tetap tampil dengan data Jan–Agu 2026 dalam **mode baca saja**; menu Input Data nonaktif.

> **Keamanan:** konfigurasi bawaan XAMPP memakai user `root` tanpa password (lihat `api/db.php`). Aplikasi ini hanya untuk dipakai di komputer sendiri (localhost). `api/.htaccess` membatasi simpan/hapus data hanya dari komputer ini; perangkat lain di jaringan yang sama hanya bisa melihat. Jangan dibuka ke internet tanpa menambahkan login dan password database.

---

## Struktur Proyek

```text
prototype_salon/
├── index.html                 # Halaman tunggal: Dashboard, Table, Input Data
├── css/style.css
├── img/logo.png
├── api/                       # Backend PHP (PDO, prepared statement)
│   ├── db.php                 # Koneksi database & helper JSON
│   ├── data.php               # GET seluruh data harian + transaksi
│   └── harian.php             # POST simpan satu hari, DELETE hapus satu hari
├── db/
│   ├── schema.sql             # Tabel `harian` & `transaksi`
│   ├── seed.sql               # Data Jan–Agu 2026 (hasil build-seed.js)
│   └── build-seed.js          # Membuat seed.sql dari js/data/*.js
├── js/
│   ├── app.js                 # Inisialisasi, navigasi tab, filter bulan
│   ├── data/                  # Data statis Jan–Agu 2026 (sumber seed & cadangan mode baca saja)
│   ├── modules/
│   │   ├── store.js           # Memuat data dari API / cadangan statis
│   │   ├── kpi.js             # KPI & filter periode
│   │   ├── charts.js          # Grafik Chart.js & status trafik
│   │   ├── table.js           # Tabel transaksi & karyawan off
│   │   ├── forecast.js        # Model forecast (JS murni)
│   │   ├── forecastPanel.js   # Kartu forecast di dashboard
│   │   └── inputForm.js       # Form Input Data
│   └── utils/formatters.js    # formatRp, escapeHtml
├── tests/                     # Tes Node: forecast, store, seed
└── modeling_forcasting/       # Dataset CSV & notebook forecasting (Python)
```

---

## Metode Forecast

Port dari notebook `modeling_forcasting/ipynb/Forecasting_Omzet_Mingguan_Salon_Sri_Ratu_Proper.ipynb` (sudah berisi hasil eksekusi):

1. Data harian dijumlah per minggu (Senin–Minggu, `W-SUN`). Target = **rata-rata omzet per hari buka** (`rata_buka`).
   - Minggu tanpa hari buka dibuang, sehingga masa tutup tidak dianggap omzet nol.
   - Minggu pertama yang tidak penuh dibuang (seperti notebook). Minggu terakhir yang belum penuh dianggap **minggu berjalan** dan menjadi target forecast.
2. Kandidat model (nama & preprocessing sama dengan notebook): Naive, MA 4/8 Minggu (Winsor), Median 4/8 Minggu, SES (Winsor+Log), Holt Damped (Winsor+Log), ARIMA(1,1,0) (Winsor+Log), **SARIMAX(1,0,0)+Lebaran (Log)**, dan Ensemble Median Top-3.
3. Backtest **expanding-window** (mulai minggu ke-12); juara = **WAPE** terendah (lalu MAE).
4. Prediksi = prediksi `rata_buka` × rencana hari buka (5/6/7). Rentang 80% = kuantil 80% |error| backtest juara pada minggu non-Lebaran.
5. Forecast butuh minimal 14 minggu operasional.

**Kecocokan dengan notebook** (data Jan–Agu 2026, minggu 31 Agu – 6 Sep, 6 hari buka):

| | Notebook | Web |
|---|---|---|
| Model juara | SARIMAX(1,0,0)+Lebaran (Log) | SARIMAX(1,0,0)+Lebaran (Log) |
| WAPE | 26,90% | 26,88% |
| Prediksi | Rp2.340.554 | Rp2.341.138 |
| Rentang 80% | Rp1.117.215 – Rp3.563.893 | Rp1.124.094 – Rp3.558.183 |

WAPE model Naive, MA, Median, dan ARIMA sama persis dengan notebook. SES/Holt sedikit berbeda karena parameternya dicari dengan grid, bukan optimizer `statsmodels`. Model Ridge, Huber, RandomForest, ExtraTrees, dan GradientBoosting tidak dibawa ke web, sehingga anggota Ensemble Top-3 bisa berbeda dari notebook.

**Tanggal Lebaran** untuk tahun berikutnya tercatat di `LEBARAN_WINDOWS` (`js/modules/forecast.js`) sebagai perkiraan. Sesuaikan dengan tanggal resmi Idul Fitri setiap tahun.

---

## Tes

```bash
node tests/forecast.test.js
node tests/store.test.js
node tests/seed.test.js
```

## Teknologi

HTML + Vanilla JavaScript (tanpa build step), Bootstrap 5.3, Bootstrap Icons, Chart.js 4.4, PHP 8 (PDO), MySQL/MariaDB (XAMPP).
