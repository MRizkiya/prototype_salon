# Input Data Harian + Forecasting Omzet — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pemilik salon bisa input data harian lewat web (tersimpan di MySQL XAMPP), dan dashboard menampilkan forecast omzet minggu depan yang dihitung ulang dari seluruh data.

**Architecture:** Frontend Vanilla JS yang ada tetap dipakai. Data dimuat dari API PHP (`api/data.php`) ke array global `DAILY_DATA`/`DETAIL_DATA` (dimutasi di tempat, karena dideklarasikan `const`). Forecast = modul JS murni (`js/modules/forecast.js`) yang bisa dites di Node. Jika API gagal, dashboard memakai data statis lama dalam mode baca saja.

**Tech Stack:** XAMPP (Apache, PHP 8.2.12 + PDO MySQL, MariaDB 10.4.32), Vanilla JS, Bootstrap 5.3.3, Chart.js 4.4.1, Node v26 (`node:assert`) untuk tes.

**Spec:** `docs/superpowers/specs/2026-12-14-input-data-forecasting-design.md`

## Global Constraints

- Tanpa build step, tanpa dependensi npm/composer baru.
- DB: `salon_sri_ratu`, user `root`, password kosong, host `127.0.0.1`.
- URL: `http://localhost/salon/` via junction `C:\xampp\htdocs\salon` → `C:\Users\AGUS FATRA\Documents\prototype_salon`.
- Kunci bulan `bln` = `YYYY-MM` (diturunkan dari `tgl`); label "Januari 2026".
- Status valid: `Buka`, `Buka (Nihil Omzet)`, `Libur / Tutup`. Hari buka = status ≠ `Libur / Tutup`.
- Total wajib tetap setelah migrasi: omzet `104984500`, OPEX `52676700`, QRIS `18664500`, TF `23194000`, 242 hari, 595 transaksi.
- Forecast: `MIN_TRAIN_WEEKS = 12`; kurang dari 14 minggu operasional → status `insufficient`; skenario 5/6/7 hari, default 6; PI 80% = kuantil 0,8 |error| backtest juara.
- Teks dari pengguna di-escape sebelum `innerHTML`.
- Folder bukan repo git: langkah commit dilewati.

## Review Focus

1. Jeda tutup berbulan-bulan lalu buka lagi (mis. data lanjut 2027-01-04) → minggu tutup tidak muncul di deret forecast; bulan "Januari 2027" terpisah dari "Januari 2026". Dites di Task 1 (`gap weeks skipped`) dan Task 2 (`month key has year`).
2. Input nominal aneh (negatif, desimal, teks, kosong) atau kategori di luar daftar → API 400, DB tidak berubah. Dites di Task 4 (curl).
3. Keterangan berisi `<script>`/`<b>` → tampil sebagai teks di tabel. Dites di Task 2 (`escapeHtml`) dan cek browser Task 7.
4. Simpan ulang tanggal yang sudah ada → transaksi lama diganti, tidak dobel. Dites di Task 4 (curl simpan 2×, hitung baris).
5. `index.html` dibuka via `file://` / MySQL mati → dashboard tetap tampil dengan data lama + banner, menu Input nonaktif. Cek browser Task 5.

---

### Task 1: Modul forecast (JS murni)

**Files:**
- Create: `js/modules/forecast.js`
- Test: `tests/forecast.test.js`

**Interfaces:**
- Consumes: array harian berbentuk `{tgl:'YYYY-MM-DD', st, omz}`.
- Produces (global `window.*` + `module.exports`):
  - `weeklySeries(daily) -> Array<{weekStart, weekEnd, omzet, nBuka, rata}>` — minggu Senin–Minggu, urut, hanya `nBuka > 0`.
  - `sesForecast(y:number[]) -> number`, `holtDampedForecast(y:number[]) -> number`
  - `FORECAST_MODELS: {[name]: (y:number[]) => number}` dengan nama `Naive`, `Moving Average 4`, `Moving Median 4`, `SES`, `Holt Damped`.
  - `backtest(weeks, modelFn, minTrain=12) -> Array<{weekEnd, yTrue, yPred}>`
  - `wape(rows) -> number` (persen)
  - `quantile(arr, q) -> number` (interpolasi linear, sama dengan `numpy.quantile` default)
  - `runForecast(daily) -> {status:'ok'|'insufficient', weeks, champion, wape, leaderboard:[{model,wape}], backtestRows, rataNext, q80, targetStart, targetEnd, scenarios:{5|6|7:{point,lo,hi}}}`

Algoritma:
- Model menerima `y = log1p(rata)` riwayat, mengembalikan log berikutnya; prediksi omzet = `expm1(pred) * nBuka[t]`.
- SES: `l0 = y[0]`; α ∈ {0.05, 0.10, …, 0.95}; pilih SSE one-step terkecil; forecast = level akhir.
- Holt Damped: `l0 = y[0]`, `b0 = y[1]-y[0]`; α ∈ {0.1..0.9 step 0.1}, β ∈ {0.05, 0.1, 0.2, 0.3}, φ ∈ {0.8, 0.9, 0.98}; one-step `l + φb`; pilih SSE terkecil.
- `runForecast`: backtest semua model + `Ensemble Median Top-3` (median prediksi 3 model WAPE terendah per fold). Juara = WAPE terendah. `rataNext` = prediksi model juara (atau median top-3) dari seluruh deret. `q80` = kuantil 0,8 dari |yPred−yTrue| juara. `targetStart/End` = minggu setelah `weekEnd` terakhir. `lo = max(0, point − q80)`.
- Tanggal dihitung di UTC (`Date.UTC`) supaya tidak bergeser zona waktu.

- [ ] **Step 1: Tulis tes gagal** `tests/forecast.test.js` (pakai `node:assert/strict`, `require('../js/modules/forecast.js')`):
  - `weekly aggregation`: harian Senin 2026-01-05 s.d. Minggu 2026-01-11, omzet 100 tiap hari, Rabu `Libur / Tutup` omzet 0 → satu minggu `{weekStart:'2026-01-05', weekEnd:'2026-01-11', omzet:600, nBuka:6, rata:100}`.
  - `gap weeks skipped`: minggu 2026-08-24..30 (buka) lalu 2027-01-04..10 (buka), tanpa data di antaranya → `weeklySeries` panjang 2, weekEnd `['2026-08-30','2027-01-10']`.
  - `ses constant`: `sesForecast([5,5,5,5])` ≈ 5 (toleransi 1e-9).
  - `holt linear`: `holtDampedForecast([1,2,3,4,5,6])` antara 6 dan 7.
  - `quantile`: `quantile([1,2,3,4,5], 0.8) === 4.2`.
  - `insufficient`: 13 minggu data → `runForecast(...).status === 'insufficient'`.
  - `ok on real data`: `runForecast(require('../js/data/dailyData.js').DAILY_DATA)` → `status 'ok'`, `targetStart '2026-08-31'`, `targetEnd '2026-09-06'`, `scenarios[6].lo <= scenarios[6].point <= scenarios[6].hi`, `wape` antara 0 dan 100, `leaderboard.length === 6`.
- [ ] **Step 2:** `node tests/forecast.test.js` → gagal "Cannot find module".
- [ ] **Step 3:** Implementasi `js/modules/forecast.js` sesuai Interfaces.
- [ ] **Step 4:** `node tests/forecast.test.js` → semua lulus, cetak `forecast tests OK`.

---

### Task 2: Normalisasi data, label bulan, escape HTML

**Files:**
- Create: `js/modules/store.js`
- Modify: `js/utils/formatters.js` (tambah `escapeHtml`)
- Test: `tests/store.test.js`

**Interfaces:**
- Produces:
  - `escapeHtml(s) -> string` (ganti `& < > " '`), global + export.
  - `HARI_ID = ['Minggu','Senin',…,'Sabtu']`, `BULAN_ID = ['Januari',…,'Desember']`.
  - `normalizeDaily(row) -> {tgl, bln:'YYYY-MM', hari, per, st, omz, opex, laba, qris, tf, keluar, saldo, off, ket}`; menerima bentuk API (`{tgl,status,omzet,opex,qris,tf,saldo,kapster_off,keterangan}`) maupun bentuk statis lama (`{tgl,st,omz,…}`). `per` = `Periode 1 (Tgl 1-10)`/`Periode 2 (Tgl 11-20)`/`Periode 3 (Tgl 21-Akhir)`. Angka dari API berupa string → `Number`.
  - `normalizeDetail(row) -> {tgl, bln, hari, per, ket, kat, kel, d, k, s, off}`; menerima bentuk API (`keterangan,kategori,kelompok,debit,kredit,saldo,kapster_off`) maupun bentuk lama.
  - `monthLabel('2026-03') -> 'Maret 2026'`.
  - `loadData() -> Promise<{source:'api'|'static'}>`: `fetch('api/data.php')`; sukses → isi ulang `DAILY_DATA`/`DETAIL_DATA` di tempat (`arr.length = 0; arr.push(...)`) dengan hasil normalisasi; gagal → normalisasi data statis yang sudah dimuat. Simpan `window.DATA_SOURCE`.

- [ ] **Step 1: Tulis tes gagal** `tests/store.test.js`:
  - `month key has year`: `normalizeDaily({tgl:'2027-01-04',status:'Buka',omzet:'650000',opex:'0',qris:'0',tf:'0',saldo:null,kapster_off:'',keterangan:''})` → `bln '2027-01'`, `hari 'Senin'`, `omz 650000` (number), `laba 650000`, `per 'Periode 1 (Tgl 1-10)'`.
  - `static shape`: `normalizeDaily(DAILY_DATA[3])` → `bln '2026-01'`, `omz 510000`, `opex 1525000`, `laba -1015000`.
  - `monthLabel`: `monthLabel('2026-03') === 'Maret 2026'`.
  - `escapeHtml`: `escapeHtml('<b>"x"&\'</b>') === '&lt;b&gt;&quot;x&quot;&amp;&#39;&lt;/b&gt;'`.
  - `totals preserved`: total `omz/opex/qris/tf` dari `DAILY_DATA.map(normalizeDaily)` = angka di Global Constraints.
- [ ] **Step 2:** `node tests/store.test.js` → gagal.
- [ ] **Step 3:** Implementasi `store.js` + `escapeHtml`.
- [ ] **Step 4:** `node tests/store.test.js` → lulus.

---

### Task 3: Database, seed, junction

**Files:**
- Create: `db/schema.sql` (DDL persis dari spec §5.2, diawali `CREATE DATABASE IF NOT EXISTS salon_sri_ratu CHARACTER SET utf8mb4; USE salon_sri_ratu;` dan `DROP TABLE IF EXISTS transaksi, harian;`)
- Create: `db/build-seed.js` (export `buildSeedSql() -> string`; dijalankan langsung → tulis `db/seed.sql`)
- Test: `tests/seed.test.js`

**Interfaces:**
- Consumes: `js/data/dailyData.js`, `js/data/detailData.js`.
- Produces: tabel `harian` (242 baris), `transaksi` (595 baris).

Mapping: harian `st→status, omz→omzet, opex, qris, tf, saldo(''→NULL), off→kapster_off, ket→keterangan`; transaksi `ket→keterangan, kat→kategori, kel→kelompok, d→debit, k→kredit, s(''→NULL)→saldo, off→kapster_off`. String SQL di-escape (`\` dan `'`). INSERT dibungkus `START TRANSACTION; … COMMIT;`, harian lebih dulu.

- [ ] **Step 1: Tes gagal** `tests/seed.test.js`: `buildSeedSql()` mengandung tepat 242 tuple harian dan 595 tuple transaksi (hitung dari array yang dipakai builder, export juga `seedRows()` → `{harian, transaksi}`); jumlah `omzet`/`kredit` OPEX sesuai Global Constraints; string `O'Brien` ter-escape jadi `O\'Brien`.
- [ ] **Step 2:** `node tests/seed.test.js` → gagal.
- [ ] **Step 3:** Implementasi, lalu `node db/build-seed.js` → `db/seed.sql` terbentuk.
- [ ] **Step 4:** `node tests/seed.test.js` → lulus.
- [ ] **Step 5: Nyalakan MySQL & Apache.** Cek `netstat -ano | grep -E ":3306|:80 "`. Jika mati, jalankan `C:\xampp\mysql\bin\mysqld.exe --defaults-file=C:\xampp\mysql\bin\my.ini` dan `C:\xampp\apache\bin\httpd.exe` di background. Jika port 80 dipakai program lain, berhenti dan laporkan ke pengguna.
- [ ] **Step 6: Impor:** `/c/xampp/mysql/bin/mysql.exe -u root < db/schema.sql && /c/xampp/mysql/bin/mysql.exe -u root salon_sri_ratu < db/seed.sql`.
- [ ] **Step 7: Verifikasi:** `mysql -u root salon_sri_ratu -e "SELECT COUNT(*),SUM(omzet),SUM(opex),SUM(qris),SUM(tf) FROM harian; SELECT COUNT(*) FROM transaksi;"` → `242 104984500 52676700 18664500 23194000` dan `595`.
- [ ] **Step 8: Junction:** `cmd //c mklink /J "C:\xampp\htdocs\salon" "C:\Users\AGUS FATRA\Documents\prototype_salon"`; `curl -s -o /dev/null -w "%{http_code}" http://localhost/salon/` → `200`.

---

### Task 4: API PHP

**Files:**
- Create: `api/db.php`, `api/data.php`, `api/harian.php`

**Interfaces:**
- `api/db.php`: `function db(): PDO` (DSN `mysql:host=127.0.0.1;dbname=salon_sri_ratu;charset=utf8mb4`, `ERRMODE_EXCEPTION`, `FETCH_ASSOC`), `function json_out($data, int $code = 200): never` (header `Content-Type: application/json; charset=utf-8`).
- `GET api/data.php` → `{harian:[…], transaksi:[…]}`, `ORDER BY tgl` (transaksi `ORDER BY tgl, id`).
- `POST api/harian.php`, body JSON `{tgl, status, omzet, saldo|null, kapster_off, pengeluaran:[{keterangan, jumlah, kategori}]}` → `{ok:true}`.
- `DELETE api/harian.php?tgl=YYYY-MM-DD` → `{ok:true}`, 404 jika tidak ada.
- Error validasi → 400 `{error:"<pesan Bahasa Indonesia>"}`; error DB → 500 `{error:"Gagal menyimpan ke database"}`.

Aturan server (POST):
- `tgl` lolos `DateTime::createFromFormat('Y-m-d')` dan sama persis setelah format ulang.
- `omzet`, `jumlah`, `saldo` (jika tidak null): integer ≥ 0 (`filter_var(..., FILTER_VALIDATE_INT, ['options'=>['min_range'=>0]])`); `keterangan` non-kosong ≤ 255 karakter; `kategori` ∈ 7 kategori pengeluaran (spec §5.4); `kapster_off` ≤ 255.
- `Libur / Tutup` → omzet harus 0 dan pengeluaran kosong; disimpan satu transaksi `LIBUR` / `Libur / Nihil` / `Non-Transaksi`.
- Selain libur: omzet > 0 → transaksi `pend.` / `Pendapatan Layanan Salon` / `Pendapatan Kotor (Omzet)` debit=omzet. Tiap pengeluaran → kredit, `kelompok` = `Penarikan Owner / Non-OPEX` untuk `Setoran ke Owner (QRIS)` dan `Setoran Tunai/Transfer ke Owner`, selain itu `Biaya Operasional (OPEX)`.
- `kapster_off` dan `saldo` ditulis di baris transaksi pertama.
- Ringkasan dihitung server: `opex` = Σ kredit OPEX, `qris`, `tf` per kategori, `keterangan` = `"ket (50,000); …"` (pemisah ribuan koma).
- Satu DB transaction: `DELETE FROM transaksi WHERE tgl=?` → `INSERT … ON DUPLICATE KEY UPDATE` harian → insert transaksi.

- [ ] **Step 1:** Implementasi tiga file.
- [ ] **Step 2: Uji curl** (catat output):
  - `curl -s http://localhost/salon/api/data.php | node -e "…"` → 242 harian, 595 transaksi.
  - POST `2027-01-04` Buka omzet 650000 + pengeluaran `listrik 50000 Utilitas…` + `qris 200000 Setoran ke Owner (QRIS)` → `{ok:true}`; DB: harian opex 50000, qris 200000; transaksi 3 baris.
  - POST ulang tanggal sama dengan 1 pengeluaran → transaksi tanggal itu jadi 2 baris (tidak dobel).
  - POST `jumlah: -5`, `jumlah: "abc"`, `jumlah: 1.5`, `tgl: "2027-02-30"`, `kategori: "Lain"` → masing-masing 400, jumlah baris DB tidak berubah.
  - DELETE `?tgl=2027-01-04` → `{ok:true}`; harian & transaksi tanggal itu hilang. DELETE lagi → 404.
- [ ] **Step 3:** Pastikan DB kembali ke 242/595.

---

### Task 5: Dashboard membaca dari API

**Files:**
- Modify: `index.html` (script tag: tambah `js/modules/store.js`, `js/modules/forecast.js`; opsi `#filterBulan` jadi hanya `ALL`; tambah banner `#bannerReadOnly` tersembunyi di atas `<main>`)
- Modify: `js/app.js` (init async: `await loadData()` lalu `buildMonthFilter()` lalu `refreshDashboard()`; banner jika `DATA_SOURCE === 'static'`)
- Modify: `js/modules/charts.js` (`monthsOrder` = bulan unik dari `daily` terurut; label via `monthLabel`; `renderChartKapsterOff(daily)` pakai data terfilter; status trafik dihitung)
- Modify: `js/modules/table.js` (`renderKapsterTable` pakai `getFilteredData().daily`; kolom Bulan pakai `monthLabel(d.bln)`; semua teks data lewat `escapeHtml`)
- Modify: `js/modules/kpi.js` (tanpa perubahan logika; `bln` kini `YYYY-MM`)

**Interfaces:**
- Produces: `buildMonthFilter()` di `app.js` (opsi dari `DAILY_DATA`, nilai `YYYY-MM`, label `monthLabel`, pertahankan pilihan jika masih ada); `refreshDashboard()` juga memanggil `renderForecastPanel()` (Task 6) jika ada; `trafficStatus(avgArr:number[]) -> string[]` di `charts.js` (rata-rata hari ≥ mean×1,10 → `High`, ≤ mean×0,90 → `Low`, selain itu `Normal`; mean dari hari yang punya data).

- [ ] **Step 1: Tes gagal** tambahkan ke `tests/store.test.js`: `trafficStatus([461485,342030,406364,377636,430545,624015,505059])` → `['Normal','Low','Normal','Low','Normal','High','High']` (require `charts.js`; guard `typeof Chart` sudah ada).
- [ ] **Step 2:** Implementasi perubahan di atas.
- [ ] **Step 3:** `node tests/store.test.js` → lulus.
- [ ] **Step 4: Cek browser** `http://localhost/salon/`: KPI "Semua Bulan" = Rp104.984.500 / Rp52.676.700 / Rp52.307.800; filter berisi "Januari 2026"…"Agustus 2026"; pilih Maret → grafik & tabel karyawan off hanya Maret; tidak ada error di console.
- [ ] **Step 5: Cek fallback:** buka `index.html` via `file://` → banner tampil, angka sama, tanpa error fatal.

---

### Task 6: Kartu forecast di dashboard

**Files:**
- Modify: `index.html` (kartu `#cardForecast` di antara baris KPI dan grafik keuangan: judul `#forecastTitle`, radio `name="forecastDays"` nilai 5/6/7 default 6, `#forecastPoint`, `#forecastRange`, `#forecastModel`, canvas `#chartForecast` tinggi 260px, `#forecastEmpty`)
- Create: `js/modules/forecastPanel.js`
- Modify: `css/style.css` (seperlunya, ikut gaya `stat-card`)

**Interfaces:**
- Consumes: `runForecast(DAILY_DATA)` (Task 1), `formatRp`.
- Produces: `renderForecastPanel()`; selalu memakai **seluruh** `DAILY_DATA` (tidak ikut filter bulan).

Tampilan (teks persis):
- Judul: `Forecast Omzet Minggu Depan (31 Agu – 6 Sep 2026)` (format tanggal `d MMM` singkatan Indonesia; tahun di akhir).
- Angka: `formatRp(point)`; rentang: `Rentang 80%: Rp… – Rp…`; model: `Model: <champion> · akurasi uji WAPE <x,x>%`.
- Grafik garis: label = `weekEnd`; dataset `Omzet Aktual` (semua minggu), `Prediksi Uji` (backtestRows juara), `Forecast` (satu titik di target) dengan error bar sederhana via dua titik `Batas Bawah`/`Batas Atas` (scatter).
- Status `insufficient`: sembunyikan angka & grafik, tampilkan `Data belum cukup untuk forecast (minimal 14 minggu operasional).`
- Ganti radio → update angka tanpa menghitung ulang model.

- [ ] **Step 1:** Implementasi.
- [ ] **Step 2: Cek browser:** judul target 31 Agu – 6 Sep 2026; ganti 5/6/7 → angka berubah proporsional; `lo ≤ point ≤ hi`; nama model & WAPE sama dengan output `node -e "console.log(require('./js/modules/forecast.js').runForecast(require('./js/data/dailyData.js').DAILY_DATA).champion)"`.

---

### Task 7: Menu Input Data

**Files:**
- Modify: `index.html` (menu sidebar ke-3 `data-tab="tab-input"` ikon `bi-plus-square`, label `Input Data`; section `#tab-input` berisi form `#formHarian` dan tabel `#tableInputTerakhir`)
- Create: `js/modules/inputForm.js`
- Modify: `js/app.js` (panggil `initInputForm()`; nonaktifkan menu jika `DATA_SOURCE === 'static'`)

**Interfaces:**
- Consumes: `loadData()`, `buildMonthFilter()`, `refreshDashboard()`, `escapeHtml`, `formatRp`, `DAILY_DATA`, `DETAIL_DATA`.
- Produces: `initInputForm()`, `renderInputTerakhir()` (10 tanggal terbaru, tombol `Ubah`/`Hapus`).

Perilaku:
- Field: `#inTgl` (date, default hari ini), `#inStatus` (3 status), `#inOmzet` (number min 0 step 1), baris pengeluaran dinamis (`keterangan` text, `jumlah` number, `kategori` select 7 opsi), tombol `+ Tambah baris`, `✕` hapus baris, `#inSaldo` (opsional), checkbox 5 karyawan (Mona, Tiara, Ayu, Reka, Mitha) masing-masing dengan pilihan `Off`/`Izin` → `kapster_off` `"Mona (Off), Ayu (Izin)"`.
- Status `Libur / Tutup` → omzet di-set 0 & dinonaktifkan, baris pengeluaran dikosongkan & dinonaktifkan.
- Simpan: jika `tgl` sudah ada di `DAILY_DATA` → `confirm('Data tanggal <tgl> sudah ada. Timpa?')`. POST ke `api/harian.php`. Sukses → alert Bootstrap hijau `Data <tgl> tersimpan.`, reset form, `await loadData(); buildMonthFilter(); refreshDashboard(); renderInputTerakhir();`. Gagal → alert merah berisi `error` dari server.
- Ubah: isi form dari `DAILY_DATA` + `DETAIL_DATA` tanggal itu (baris kredit → pengeluaran; omzet dari `omz`; parse `kapster_off`).
- Hapus: `confirm('Hapus data <tgl>?')` → DELETE → muat ulang seperti simpan.

- [ ] **Step 1:** Implementasi.
- [ ] **Step 2: Cek browser (alur Review Focus 1, 3, 4):**
  - Input `2027-01-04` Buka omzet 650000, pengeluaran `<b>listrik</b>` 50000 Utilitas, Mona Off → tersimpan; filter bulan muncul "Januari 2027"; tab Table menampilkan `<b>listrik</b>` sebagai teks; KPI Semua Bulan naik Rp650.000.
  - Ubah tanggal itu, simpan ulang → tidak ada transaksi dobel.
  - Hapus → kembali ke angka awal; "Januari 2027" hilang dari filter.
  - Status Libur → omzet & pengeluaran terkunci.
- [ ] **Step 3:** Pastikan DB kembali 242/595.

---

### Task 8: Dokumentasi & verifikasi akhir

**Files:**
- Modify: `README.md` (ganti struktur & cara jalan: nyalakan Apache+MySQL di XAMPP Control Panel, impor `db/schema.sql` lalu `db/seed.sql` via phpMyAdmin, buat junction, buka `http://localhost/salon/`; fitur Input Data & Forecast; hapus referensi file monolitik, classifier, MA-7, donut)
- Modify: `HANDOVER.md` (struktur file baru, menu Input Data, kartu Forecast, alur data API → store; changelog entri 2026-12-14; catatan keamanan: root tanpa password, hanya localhost)

- [ ] **Step 1:** Perbarui dokumen.
- [ ] **Step 2:** Jalankan semua tes: `node tests/forecast.test.js && node tests/store.test.js && node tests/seed.test.js` → semua OK.
- [ ] **Step 3:** Cek ulang browser cepat: dashboard, table, input, forecast tanpa error console.
