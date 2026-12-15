# 📋 PROYEK HANDOVER & KONTEKS SISTEM: SALON SRI RATU DSS

Dokumen ini dibuat agar percakapan baru / asisten AI baru dapat langsung memahami arsitektur, sejarah perubahan, dan status terkini dari proyek dashboard tanpa kehilangan konteks.

---

## 1. 🏢 Ringkasan Bisnis & Domain Data
- **Nama Usaha**: Salon Sri Ratu (Lokasi: Rantau, Kabupaten Tapin, Kalimantan Selatan).
- **Aplikasi**: *Executive Decision Support System (DSS)* Analitika Keuangan & Operasional UMKM.
- **Periode Data**: Januari – Agustus 2026 sebagai data awal (salon rehat setelah 30 Agustus 2026). Data baru diinput pemilik lewat menu *Input Data* saat salon buka lagi.
- **Sumber Data**: 595 baris transaksi buku kas fisik mitra salon + 242 hari catatan operasional harian (2026-01-01 s/d 2026-08-30), kini tersimpan di MySQL `salon_sri_ratu`.
- **Core Value / Problem Solved**:
  Kasir sebelumnya mencatat penarikan kas oleh pemilik (*QRIS* Rp18,66 Jt & *Transfer* Rp23,19 Jt = Rp41,86 Jt) di kolom pengeluaran/kredit bercampur dengan biaya operasional riil salon. Dashboard ini mengoreksi laba semu tersebut dan memisahkan secara akurat antara **Beban Operasional Asli (OPEX)** dan laba usaha.

---

## 2. 🛠️ Tech Stack & Arsitektur Kode
- **Arsitektur**: Modular Vanilla JavaScript + HTML5 (tanpa *build step*) + backend PHP kecil di XAMPP.
- **Backend**: PHP 8.2 (PDO, prepared statement) + MySQL/MariaDB XAMPP, database `salon_sri_ratu` (tabel `harian`, `transaksi`). Diakses di `http://localhost/salon/` lewat junction `C:\xampp\htdocs\salon` → folder proyek.
- **Alur data**: `api/data.php` → `js/modules/store.js` (`loadData()`) mengisi ulang `DAILY_DATA`/`DETAIL_DATA` di tempat → modul lain merender. Jika API gagal (mis. dibuka via `file://`), dipakai data statis `js/data/*.js` dalam mode baca saja (banner kuning, menu Input nonaktif).
- **Kunci bulan**: `bln` = `YYYY-MM` (diturunkan dari `tgl`), label "Januari 2026". Format lama `"01 - Januari"` sudah tidak dipakai karena tidak memuat tahun.
- **UI Framework**: Bootstrap 5.3.3 (CDN) + Bootstrap Icons 1.11.3.
- **Font Typography**: Google Fonts (*Plus Jakarta Sans* untuk headings, *Inter* untuk body text, *JetBrains Mono* untuk angka/kode).
- **Visualisasi Grafik**: Chart.js 4.4.1 (UMD CDN).
- **Aset Gambar**: `img/logo.png` (Logo resmi Salon Sri Ratu warna emas berlatar hitam, digunakan untuk brand sidebar dan favicon).

---

## 3. 📂 Struktur File & Peran Modul
```text
prototype_salon/
├── index.html               # Halaman tunggal UI (Sidebar + 3 Panel: Dashboard, Table, Input Data)
├── HANDOVER.md / README.md
├── api/
│   ├── db.php               # db(): PDO, json_out()
│   ├── data.php             # GET {harian, transaksi}
│   └── harian.php           # POST upsert satu hari (ringkasan dihitung server), DELETE ?tgl=
├── db/
│   ├── schema.sql           # DROP + CREATE tabel harian & transaksi
│   ├── seed.sql             # Data Jan–Agu 2026
│   └── build-seed.js        # Generator seed.sql dari js/data/*.js
├── css/style.css
├── img/logo.png
├── js/
│   ├── app.js               # Init async, navigasi tab, buildMonthFilter(), refreshDashboard()
│   ├── data/                # dailyData.js (242 hari), detailData.js (595 baris) — sumber seed & cadangan
│   ├── modules/
│   │   ├── store.js         # loadData(), normalizeDaily/Detail(), monthLabel()
│   │   ├── kpi.js           # updateKPIs() & getFilteredData()
│   │   ├── charts.js        # Grafik bulanan/harian/karyawan + trafficStatus()
│   │   ├── table.js         # Tabel karyawan off & transaksi (teks di-escape)
│   │   ├── forecast.js      # runForecast() — JS murni, dites di Node
│   │   ├── forecastPanel.js # Kartu forecast di Dashboard
│   │   ├── inputForm.js     # Form Input Data (simpan/ubah/hapus)
│   │   ├── classifier.js    # Tidak dimuat (arsip)
│   │   └── optimizer.js     # Tidak dimuat (arsip)
│   └── utils/formatters.js  # formatRp(), escapeHtml()
├── tests/                   # forecast/store/seed .test.js (node:assert)
├── docs/superpowers/        # Spec & rencana implementasi fitur input + forecast
└── modeling_forcasting/     # Dataset CSV & notebook Python
```

---

## 4. 🧭 Struktur Antarmuka & Fitur Aktif

Aplikasi menggunakan layout sidebar di sebelah kiri dan konten utama di sebelah kanan dengan 3 menu:

### A. Menu 1: Dashboard (`#tab-dashboard`)
1. **Top Navbar Header**:
   - Tombol burger menu (hanya tampil di layar HP/mobile).
   - Filter Periode Global (`#filterBulan`): Pilihan *"Semua Bulan"*, *"01 - Januari 2026"*, s/d *"08 - Agustus 2026"*.
2. **Ringkasan 3 Kartu Metrik Finansial**:
   - **OMZET KOTOR**: Total omzet kotor, jumlah hari buka, dan rata-rata omzet per hari buka.
   - **BEBAN OPERASIONAL**: Total biaya operasional murni (OPEX).
   - **LABA BERSIH**: Laba bersih operasional salon (Omzet dikurang OPEX).
3. **Kartu Grafik Keuangan (Bulanan & Harian Terpadu)**:
   - Dilengkapi dropdown switcher di pojok kanan kartu (`#selectTipeKeuangan`) untuk beralih antara:
     - **Keuangan Bulanan**: Grafik batang 3 metrik (*Omzet Kotor*, *Beban Operasional*, *Laba Bersih*). Otomatis rapat dan mepet di tengah (`categoryPercentage: 0.2`) saat filter memilih 1 bulan saja.
     - **Keuangan Harian**: Grafik batang 7 hari (*Senin – Minggu*) membandingkan nilai *Rata-rata* vs *Nilai Tengah* omzet per hari dengan batang rapat berdempetan.
4. **Tabel Trafik Harian**:
   - Selalu tampil permanen berisi 4 kolom: *Hari Operasional*, *Rata-rata*, *Nilai Tengah*, dan *Status Trafik* (`Normal`, `Low`, `High`).
5. **Bagian Operasional Karyawan**:
   - Kartu kiri: Grafik batang frekuensi hari libur karyawan (Senin s/d Minggu).
   - Kartu kanan: Tabel *"Tanggal Karyawan Off / Izin"* dilengkapi filter nama karyawan (*Semua Karyawan, Mona, Tiara, Ayu, Reka, Mitha*).

2b. **Kartu Forecast Omzet Mingguan** (`#cardForecast`, di bawah KPI):
   - Port dari notebook (versi yang sudah dijalankan ada di `modeling_forcasting/ipynb/`). Selalu memakai seluruh data (tidak ikut filter bulan).
   - Agregasi Senin–Minggu, target `rata_buka`; minggu tanpa hari buka dibuang (jeda tutup tidak dihitung Rp0). Minggu pertama yang tidak penuh dibuang; minggu terakhir yang belum penuh = target (minggu berjalan), jika tidak ada maka target = minggu berikutnya.
   - Model sama nama & preprocessing dengan notebook: Naive, MA 4/8 (Winsor), Median 4/8, SES/Holt Damped/ARIMA(1,1,0) (Winsor+Log), SARIMAX(1,0,0)+Lebaran (Log; regresi galat AR(1) dengan dummy minggu Lebaran, conditional least squares), Ensemble Median Top-3. Juara = WAPE terendah lalu MAE. Pada data Jan–Agu: SARIMAX, WAPE 26,88% (notebook 26,90%), prediksi 6 hari Rp2.341.138 (notebook Rp2.340.554). `tests/forecast.test.js` mengunci angka ini.
   - Jendela Lebaran per tahun di `LEBARAN_WINDOWS` (2027+ masih perkiraan).
   - Skenario 5/6/7 hari buka (default 6), rentang 80% = kuantil 0,8 |error| backtest juara pada minggu non-Lebaran. < 14 minggu operasional → pesan "Data belum cukup".
   - Status trafik harian kini dihitung: rata-rata hari ≥ +10% dari rata-rata ketujuh hari → High, ≤ −10% → Low.

### B. Menu 2: Table (`#tab-table`)
- **Data Transaksi**:
  - Penjelajah 595 baris transaksi riil.
  - Fitur pencarian teks langsung (*search box*).
  - Filter kelompok arus kas (*Semua Kelompok, Omzet/Penerimaan, Beban Operasional, Setoran ke Owner*).

---

### C. Menu 3: Input Data (`#tab-input`)
- Form rekap harian: tanggal (bebas), status, omzet, baris pengeluaran/setoran (7 kategori), saldo laci opsional, karyawan off/izin (format `"Mona (Off), Ayu (Izin)"`).
- Status *Libur / Tutup* mengunci omzet & pengeluaran. Tanggal yang sudah ada → konfirmasi timpa.
- Tabel *Data Terakhir* (10 tanggal terbaru) dengan tombol ubah & hapus.
- Server memvalidasi semua input (400 + pesan Bahasa Indonesia) dan menghitung `opex/qris/tf/keterangan` sendiri.

---

## 5. 📜 Riwayat Keputusan Desain & Perubahan Penting (Changelog)
0. **2026-12-14 — Input Data + Forecast + MySQL**: data pindah ke MySQL XAMPP, menu Input Data, kartu forecast, filter bulan dinamis berformat `YYYY-MM`, grafik & tabel karyawan off ikut filter bulan, status trafik dihitung dari data, teks input di-escape. Spec & plan di `docs/superpowers/`. **Keamanan**: `root` tanpa password, hanya untuk localhost.
Berikut catatan komponen yang sengaja diubah/dihapus agar tidak dimunculkan kembali secara keliru:
1. **Simulasi Classifier**: Dihilangkan sejak awal, diganti menjadi penjelajah tabel data explorer.
2. **Komponen Tambahan yang Dihapus (Sesuai Arahan Pengguna)**:
   - *Insight Card* (Laba Semu) $\rightarrow$ Dihapus.
   - Grafik *MA-7 (Moving Average)* $\rightarrow$ Dihapus.
   - Grafik *Siklus 10-Harian (Payday Effect)* $\rightarrow$ Dihapus.
   - Alat *Cash Drawer Optimizer* (Kalkulator batas tarik kas laci) $\rightarrow$ Dihapus.
   - Kotak *Catatan/Rekomendasi Kapster* $\rightarrow$ Dihapus.
   - *Footer* di bagian paling bawah $\rightarrow$ Dihapus.
   - Grafik Doughnut *Komposisi Pengeluaran Laci (Kolom K)* $\rightarrow$ Dihapus.
   - Kartu Metrik ke-4 *Setoran ke Owner (Prive)* $\rightarrow$ Dihapus dari ringkasan KPI dan grafik bulanan.
   - Breadcrumb *"Pages / Dashboard"*, tombol *"Reset"*, dan ikon tanggal di header $\rightarrow$ Dihapus.
   - Kolom *"Evaluasi"* dan *"Keputusan Bisnis & Rekomendasi Aksi"* di tabel harian & karyawan $\rightarrow$ Dihapus.
   - Kotak info bawah sidebar (*Data Aktif: Jan – Agu 2026 / Rantau, Kab. Tapin*) $\rightarrow$ Dihapus.
   - Kolom visual *"Kategori Layanan / Biaya"* dan *"Kelompok Arus Kas"* di tabel transaksi $\rightarrow$ Dihapus.
3. **Penyederhanaan Gaya Sidebar**:
   - Gaya warna ungu cerah dan bayangan tebal (*creative tim purple gradient*) dihilangkan total karena dianggap terlalu mencolok.
   - Diganti menjadi gaya **minimalis modern**: tombol menu yang aktif berwarna latar netral abu-abu terang (`#f1f5f9`) dengan tulisan dan ikon **hitam pekat tebal (`#0f172a`, `font-weight: 700`)**.
   - Subjudul *"DSS ANALYTICS"* dihapus; logo gunting diganti dengan logo resmi [**`img/logo.png`**](img/logo.png).

---

## 6. 💡 Template Prompt untuk Memulai Sesi Baru
Jika ingin membuka sesi percakapan baru dengan AI lain / melanjutkan proyek ini, Anda cukup menyalin pesan berikut:

> *"Halo! Saya ingin melanjutkan pengembangan dashboard Salon Sri Ratu. Proyek ini sudah dirapikan dengan Bootstrap 5.3, vanilla JS modular, dan Chart.js. Mohon baca file `HANDOVER.md` terlebih dahulu untuk memahami arsitektur, struktur file, dan riwayat fitur yang sudah disederhanakan."*

