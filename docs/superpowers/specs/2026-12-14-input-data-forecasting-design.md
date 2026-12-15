# Desain: Input Data Harian + Forecasting Omzet di Dashboard Salon Sri Ratu

Tanggal: 2026-12-14 · Proyek matkul DSSB

## 1. Maksud & alasan

Data dashboard berhenti di 30 Agustus 2026 karena salon rehat beroperasi. Salon akan buka lagi di tanggal yang belum diketahui. Saat itu pemilik harus bisa:

1. **Mengisi data harian sendiri lewat web**, di tanggal berapa pun. Data langsung tampil di KPI, grafik, dan tabel.
2. **Melihat forecast omzet minggu berikutnya** di dashboard. Saat ini forecast dihitung dari data Jan–Agu. Setiap ada data baru, forecast otomatis dihitung ulang.

Forecasting memakai metode dari notebook `modeling_forcasting/ipynb/...Proper.ipynb`, dibawa ke web supaya bisa dipakai sebagai alat bantu keputusan (DSS), bukan sekadar laporan statis.

## 2. Tujuan, bukan tujuan, anti-tujuan

**Tujuan**
- Form input rekap harian. Data tersimpan permanen di MySQL.
- Data lama (242 hari, 595 transaksi) dipindah ke MySQL. Dashboard membaca dari database.
- Panel forecast: prediksi total omzet minggu berikutnya + rentang 80%, untuk skenario 5/6/7 hari buka.
- Forecast tahan jeda tutup panjang. Minggu tanpa hari buka dilewati, tidak dihitung omzet Rp0.
- Filter bulan dinamis, termasuk bulan/tahun baru (mis. "Januari 2027").

**Bukan tujuan (tidak dikerjakan sekarang)**
- Login/akun pengguna. Aplikasi hanya dipakai di localhost.
- Hosting online.
- Variabel Lebaran (`is_lebaran`) dan model berat (SARIMAX, RandomForest, dst.) di web.
- Export Excel. Bisa lewat phpMyAdmin; tombol export bisa menyusul.
- Mengubah notebook.

**Anti-tujuan (gagal walau "jalan")**
- Forecast anjlok/ngaco gara-gara bulan-bulan tutup dihitung sebagai omzet nol.
- Data yang diinput pemilik hilang (mis. hanya tersimpan di browser).
- Angka dashboard lama (omzet Rp104.984.500, OPEX Rp52.676.700) berubah setelah migrasi ke MySQL.

## 3. Batasan

- Mesin pengembangan: XAMPP sudah terpasang (`C:\xampp`, PHP 8.2.12, MariaDB 10.4.32, phpMyAdmin). Node v26 tersedia untuk skrip bantu dan tes.
- Frontend tetap seperti sekarang: Vanilla JS tanpa build, Bootstrap 5.3, Chart.js 4.4.1 (CDN).
- Folder project tetap di `Documents\prototype_salon` (nama folder induk mengandung spasi).
- MySQL XAMPP bawaan: user `root` tanpa password. Hanya aman untuk localhost.

## 4. Pendekatan yang dipertimbangkan

| Pendekatan | Kelebihan | Kekurangan |
|---|---|---|
| **A. XAMPP: PHP + MySQL** (dipilih) | Sesuai usul pengguna, alat sudah terpasang, phpMyAdmin enak untuk demo ke dosen | Apache + MySQL harus dinyalakan dulu |
| B. Node.js + SQLite | Satu perintah `npm start`, tanpa dependensi | Tidak ada GUI database, kurang familiar di matkul |
| C. Server menulis ke CSV/Excel | File bisa dibuka di Excel, sama dengan input notebook | File terkunci Windows saat dibuka di Excel → penyimpanan gagal |

Pengguna memilih **A** ("terserah kamu bagusnya gimana" setelah rekomendasi A).

Forecast dihitung di **browser (JS)**, bukan PHP/Python. Alasannya: tanpa dependensi tambahan, dan forecast langsung ikut berubah setiap data dimuat ulang.

## 5. Desain

### 5.1 Penyajian lewat XAMPP
- Junction folder: `C:\xampp\htdocs\salon` → `C:\Users\AGUS FATRA\Documents\prototype_salon` (`mklink /J`). Konfigurasi Apache tidak diubah.
- URL: `http://localhost/salon/`.

### 5.2 Database `salon_sri_ratu`

```sql
CREATE TABLE harian (
  tgl         DATE PRIMARY KEY,
  status      ENUM('Buka','Buka (Nihil Omzet)','Libur / Tutup') NOT NULL,
  omzet       INT UNSIGNED NOT NULL DEFAULT 0,
  opex        INT UNSIGNED NOT NULL DEFAULT 0,
  qris        INT UNSIGNED NOT NULL DEFAULT 0,
  tf          INT UNSIGNED NOT NULL DEFAULT 0,
  saldo       INT NULL,
  kapster_off VARCHAR(255) NOT NULL DEFAULT '',
  keterangan  TEXT
);
CREATE TABLE transaksi (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  tgl       DATE NOT NULL,
  keterangan VARCHAR(255) NOT NULL,
  kategori  VARCHAR(100) NOT NULL,
  kelompok  VARCHAR(50)  NOT NULL,
  debit     INT UNSIGNED NOT NULL DEFAULT 0,
  kredit    INT UNSIGNED NOT NULL DEFAULT 0,
  saldo     INT NULL,
  kapster_off VARCHAR(255) NOT NULL DEFAULT '',
  INDEX (tgl),
  FOREIGN KEY (tgl) REFERENCES harian(tgl) ON DELETE CASCADE
);
```

- `laba`, `hari`, `bulan`, `periode` tidak disimpan. Semua diturunkan dari `tgl` dan angka di sisi JS.
- **Kunci bulan memakai `YYYY-MM`**, bukan `"01 - Januari"` seperti sekarang. Format lama tidak punya tahun, jadi Januari 2027 akan tercampur dengan Januari 2026.
- File `db/schema.sql` dan `db/seed.sql`. `seed.sql` dihasilkan skrip `db/build-seed.js` dari `js/data/dailyData.js` dan `js/data/detailData.js`. Impor lewat phpMyAdmin atau `mysql.exe`.

### 5.3 API PHP (`api/`)
- `api/db.php`: koneksi PDO (`utf8mb4`, `ERRMODE_EXCEPTION`). Kredensial di satu tempat.
- `api/data.php`
  - `GET` → `{ harian: [...], transaksi: [...] }`, diurutkan per tanggal.
- `api/harian.php`
  - `POST` (JSON) → simpan satu hari (upsert). Dalam satu transaksi DB: hapus baris `transaksi` tanggal itu, lalu tulis ulang `harian` + `transaksi`. Ringkasan `omzet/opex/qris/tf` **dihitung server** dari baris transaksi, bukan dipercaya dari klien.
  - `DELETE ?tgl=YYYY-MM-DD` → hapus hari itu (transaksi ikut terhapus via cascade).
- Validasi server: tanggal valid, status sesuai enum, nominal bilangan bulat ≥ 0, kategori dari daftar tetap. Error → HTTP 400 + `{error: "..."}`.
- Semua query memakai prepared statement.

### 5.4 Form "Input Data" (menu sidebar ke-3)

```
┌ Input Data Harian ─────────────────────────────────┐
│ Tanggal [2027-01-04 📅]   Status [Buka ▾]          │
│ Omzet hari ini (Rp) [ 650000 ]                     │
│ Pengeluaran / setoran laci                          │
│  Keterangan      Jumlah     Kategori               │
│  [listrik    ]  [ 50000 ]  [Utilitas ...     ▾] ✕  │
│  [qris       ]  [200000 ]  [Setoran ke Owner (QRIS)▾] ✕│
│  + Tambah baris                                     │
│ Saldo laci (opsional) [ ]                           │
│ Karyawan off/izin: ☐Mona ☐Tiara ☐Ayu ☐Reka ☐Mitha  │
│   (tiap yang dicentang: ( )Off (•)Izin)             │
│ [Simpan]                                            │
├ Data terakhir diinput ─────────────────────────────┤
│ 2027-01-04 Senin  Rp650.000  [Ubah] [Hapus]        │
└─────────────────────────────────────────────────────┘
```

- Pilihan kategori = 7 kategori yang ada di data. `kelompok` diturunkan: 2 kategori setoran → `Penarikan Owner / Non-OPEX`, sisanya → `Biaya Operasional (OPEX)`.
- Omzet disimpan sebagai satu baris transaksi `Pendapatan Layanan Salon` (debit).
- `harian.keterangan` dibentuk server dari baris pengeluaran, format sama dengan data lama: `"listrik (50,000); qris (200,000)"`.
- Status `Libur / Tutup` → omzet & baris pengeluaran dinonaktifkan. Hari libur tidak wajib diisi; hari tanpa data dianggap tidak ada.
- Tanggal yang sudah ada → konfirmasi "Data tanggal ini sudah ada, timpa?". Tombol **Ubah** memuat data tanggal itu ke form.
- Format kapster off: `"Mona (Off), Ayu (Izin)"`. Filter karyawan yang lama (`includes(nama)`) tetap jalan.
- Setelah simpan/hapus: muat ulang data, lalu render ulang seluruh dashboard dan forecast.

### 5.5 Pemuatan data & fallback
- `js/modules/store.js`: `loadData()` mengambil `api/data.php`, lalu mengisi `DAILY_DATA`/`DETAIL_DATA` dalam bentuk objek yang sama dengan sekarang (`tgl, bln, hari, per, st, omz, opex, ...`). Modul lain cukup diubah sedikit.
- Jika API gagal (mis. `index.html` dibuka dengan klik ganda), dashboard memakai data statis `dailyData.js`/`detailData.js` + banner "Mode baca saja — jalankan lewat XAMPP untuk input data". Menu Input dinonaktifkan.

### 5.6 Perubahan dashboard yang ikut
- Opsi filter bulan dibangkitkan dari data (`YYYY-MM` → "Januari 2026"). `monthsOrder` di `charts.js` dibuat dinamis.
- Grafik & tabel karyawan off ikut filter bulan (sekarang tidak ikut).
- Status trafik harian (Normal/Low/High) dihitung dari data, tidak di-hardcode. Aturan: rata-rata hari itu ≥ +10% dari rata-rata ketujuh hari → High; ≤ −10% → Low; selain itu Normal. Pada data Jan–Agu aturan ini menghasilkan label yang sama persis dengan label hardcode sekarang.
- Teks hasil input pengguna (keterangan, nama) di-escape sebelum masuk `innerHTML`.

### 5.7 Forecasting (`js/modules/forecast.js`), versi ringan dari notebook

1. **Agregasi mingguan** (Senin–Minggu, seperti `W-SUN`): `omzet_total`, `n_buka` (hari berstatus Buka/Buka (Nihil Omzet)), `rata_buka = omzet_total / n_buka`.
2. **Minggu dengan `n_buka = 0` dibuang**, termasuk jeda tutup berbulan-bulan. Deret yang dimodelkan = minggu-minggu operasional berurutan. Minggu parsial dipertahankan karena sudah dinormalisasi per hari buka.
3. **Kandidat model** pada `log1p(rata_buka)`: Naive, Moving Average 4, Moving Median 4, SES (α dicari grid 0,05–0,95, SSE minimum), Holt Damped (grid α, β, φ∈{0,8; 0,9; 0,98}), dan Ensemble median Top-3.
4. **Backtest expanding-window**: mulai minggu ke-12 (`MIN_TRAIN_WEEKS = 12`). Prediksi `rata_buka × n_buka` aktual dibandingkan total aktual. Model juara = WAPE terendah. Dihitung ulang setiap data dimuat, jadi juara bisa berganti saat data bertambah.
5. **Interval 80%**: ± kuantil 80% dari |error| backtest model juara, batas bawah minimal 0.
6. **Target**: minggu setelah minggu operasional terakhir. Skenario 5/6/7 hari buka, default 6.
7. **Data kurang** (< 14 minggu operasional → backtest < 2 titik): panel menampilkan "Data belum cukup untuk forecast" dan tidak menebak.

**Tampilan di Dashboard** (kartu baru di bawah KPI):

```
┌ Forecast Omzet Minggu Depan (31 Agu – 6 Sep 2026) ──┐
│ Hari buka: (5) (•6) (7)                               │
│ Rp2.850.000   rentang 80%: Rp2.300.000 – Rp3.400.000  │
│ Model: Holt Damped · akurasi uji WAPE 14,2%           │
│ [grafik: omzet mingguan aktual + garis prediksi uji   │
│  + titik forecast dengan rentang]                     │
└───────────────────────────────────────────────────────┘
```

Angka di sketsa hanya ilustrasi.

### 5.8 Pengujian
- `tests/forecast.test.js` (Node, `assert`, tanpa library): agregasi mingguan, minggu tutup dibuang, SES pada deret konstan = konstanta, ensemble = median, kasus data kurang.
- `tests/seed.test.js`: total omzet/OPEX/QRIS/TF hasil seed sama dengan data lama.
- Uji API manual dengan `curl`: simpan, timpa, hapus, input tidak valid → 400.
- Cek di browser: angka KPI "Semua Bulan" sama dengan sebelum migrasi; input satu hari bulan baru → bulan muncul di filter, forecast bergeser.

### 5.9 Dokumentasi
- `README.md` dan `HANDOVER.md` diperbarui: cara menyalakan XAMPP, impor database, URL, menu Input, panel Forecast. Bagian README yang usang dibuang.

## 6. Keputusan yang dibuat Claude (bisa dikoreksi)
- Junction `htdocs\salon` daripada memindahkan folder atau mengubah konfigurasi Apache.
- Form berbasis rekap harian + baris pengeluaran (bukan input per transaksi bebas), supaya tabel Transaksi tetap terisi.
- Model forecast di web hanya keluarga ringan (5 model + ensemble). Model juara dipilih otomatis lewat backtest yang sama dengan notebook.
- Aturan ±10% untuk status trafik.
- Default skenario 6 hari buka.
- Tidak ada login; aplikasi hanya untuk localhost.

## 7. Diserahkan ke pembangun
- Gaya visual kartu forecast & form mengikuti `css/style.css` yang ada.
- Detail grid search & pembulatan angka tampilan.
- Penamaan fungsi internal.
