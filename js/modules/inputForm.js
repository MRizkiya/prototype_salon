/**
 * Input Form Module - Form input / ubah / hapus data harian lewat API PHP.
 */

const KATEGORI_PENGELUARAN = [
  "Gaji, Lembur & Kasbon Staf",
  "Belanja Bahan & Produk Salon",
  "Utilitas (Listrik, Air, Wifi, Gas)",
  "Servis Alat & Perlengkapan Salon",
  "Operasional Umum (Laundry, Parkir, Admin, Konsumsi)",
  "Setoran ke Owner (QRIS)",
  "Setoran Tunai/Transfer ke Owner",
];
const KARYAWAN = ["Mona", "Tiara", "Ayu", "Reka", "Mitha"];

const $ = (id) => document.getElementById(id);

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function showInputAlert(type, msg) {
  const el = $("inputAlert");
  el.className = `alert alert-${type} small`;
  el.textContent = msg;
}

function addPengeluaranRow(ket = "", jumlah = "", kategori = KATEGORI_PENGELUARAN[0]) {
  const row = document.createElement("div");
  row.className = "row g-2 align-items-center pengeluaran-row";
  row.innerHTML = `
    <div class="col-12 col-sm-3"><input type="text" maxlength="255" class="form-control form-control-sm in-ket" placeholder="Keterangan" aria-label="Keterangan pengeluaran"></div>
    <div class="col-5 col-sm-3"><input type="number" min="1" step="1" inputmode="numeric" class="form-control form-control-sm in-jml" placeholder="Jumlah" aria-label="Jumlah (Rp)"></div>
    <div class="col-5 col-sm-5"><select class="form-select form-select-sm in-kat" aria-label="Kategori">${KATEGORI_PENGELUARAN.map(k => `<option>${escapeHtml(k)}</option>`).join("")}</select></div>
    <div class="col-2 col-sm-1 text-end"><button type="button" class="btn btn-sm btn-light border btn-hapus-baris" aria-label="Hapus baris"><i class="bi bi-x-lg"></i></button></div>`;
  row.querySelector(".in-ket").value = ket;
  row.querySelector(".in-jml").value = jumlah;
  row.querySelector(".in-kat").value = kategori;
  $("rowsPengeluaran").appendChild(row);
}

function renderKaryawanInputs() {
  $("inKaryawan").innerHTML = KARYAWAN.map(n => `
    <div class="d-flex align-items-center gap-2">
      <input class="form-check-input mt-0 in-off-cek" type="checkbox" id="off${n}" value="${n}">
      <label class="form-check-label small" for="off${n}" style="min-width: 60px;">${n}</label>
      <select class="form-select form-select-sm in-off-jenis" data-nama="${n}" style="width: auto;" disabled aria-label="Jenis absen ${n}">
        <option>Off</option><option>Izin</option>
      </select>
    </div>`).join("");
}

function applyStatusLock() {
  const libur = $("inStatus").value === "Libur / Tutup";
  $("inOmzet").disabled = libur;
  $("fsPengeluaran").disabled = libur;
  if (libur) {
    $("inOmzet").value = "";
    $("rowsPengeluaran").innerHTML = "";
  }
}

function resetForm(tgl = todayIso()) {
  $("formHarian").reset();
  $("inTgl").value = tgl;
  $("rowsPengeluaran").innerHTML = "";
  addPengeluaranRow();
  document.querySelectorAll(".in-off-jenis").forEach(s => { s.disabled = true; s.value = "Off"; });
  applyStatusLock();
}

function collectPayload() {
  const pengeluaran = [...document.querySelectorAll(".pengeluaran-row")]
    .map(r => ({
      keterangan: r.querySelector(".in-ket").value.trim(),
      jumlah: r.querySelector(".in-jml").value.trim(),
      kategori: r.querySelector(".in-kat").value,
    }))
    .filter(p => p.keterangan !== "" || p.jumlah !== ""); // baris kosong diabaikan
  const kapsterOff = [...document.querySelectorAll(".in-off-cek:checked")]
    .map(c => `${c.value} (${document.querySelector(`.in-off-jenis[data-nama="${c.value}"]`).value})`)
    .join(", ");
  return {
    tgl: $("inTgl").value,
    status: $("inStatus").value,
    omzet: $("inOmzet").value.trim() || "0",
    saldo: $("inSaldo").value.trim() || null,
    kapster_off: kapsterOff,
    pengeluaran,
  };
}

async function reloadEverything() {
  await loadData();
  buildMonthFilter();
  refreshDashboard();
  renderInputTerakhir();
}

async function submitHarian(e) {
  e.preventDefault();
  const payload = collectPayload();
  if (!payload.tgl) return showInputAlert("danger", "Tanggal wajib diisi.");
  if (DAILY_DATA.some(d => d.tgl === payload.tgl) && !confirm(`Data tanggal ${payload.tgl} sudah ada. Timpa?`)) return;

  const btn = $("btnSimpan");
  btn.disabled = true;
  try {
    const res = await fetch("api/harian.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Gagal menyimpan (HTTP ${res.status})`);
    await reloadEverything();
    resetForm();
    showInputAlert("success", `Data ${payload.tgl} tersimpan.`);
  } catch (err) {
    showInputAlert("danger", err.message === "Failed to fetch" ? "Server tidak dapat dihubungi. Pastikan Apache & MySQL di XAMPP menyala." : err.message);
  } finally {
    btn.disabled = false;
  }
}

function loadIntoForm(tgl) {
  const day = DAILY_DATA.find(d => d.tgl === tgl);
  if (!day) return;
  resetForm(tgl);
  $("inStatus").value = day.st;
  applyStatusLock();
  if (day.st !== "Libur / Tutup") $("inOmzet").value = day.omz || "";
  $("inSaldo").value = day.saldo;

  const kredit = DETAIL_DATA.filter(r => r.tgl === tgl && r.k > 0);
  if (kredit.length) {
    $("rowsPengeluaran").innerHTML = "";
    kredit.forEach(r => addPengeluaranRow(r.ket, r.k, KATEGORI_PENGELUARAN.includes(r.kat) ? r.kat : KATEGORI_PENGELUARAN[0]));
  }

  // Format lama "Mona (Off 1)" maupun baru "Mona (Off)"
  for (const m of (day.off || "").matchAll(/([A-Za-z]+)\s*\((Off|Izin)/gi)) {
    const cek = $(`off${m[1]}`);
    if (!cek) continue;
    cek.checked = true;
    const jenis = document.querySelector(`.in-off-jenis[data-nama="${m[1]}"]`);
    jenis.disabled = false;
    jenis.value = m[2].toLowerCase() === "izin" ? "Izin" : "Off";
  }
  showInputAlert("info", `Mengubah data ${tgl}. Tekan Simpan untuk menimpa.`);
  $("formHarian").scrollIntoView({ behavior: "smooth" });
}

async function hapusHarian(tgl) {
  if (!confirm(`Hapus data ${tgl}?`)) return;
  try {
    const res = await fetch(`api/harian.php?tgl=${encodeURIComponent(tgl)}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Gagal menghapus (HTTP ${res.status})`);
    await reloadEverything();
    showInputAlert("success", `Data ${tgl} dihapus.`);
  } catch (err) {
    showInputAlert("danger", err.message);
  }
}

function renderInputTerakhir() {
  const body = $("tableInputTerakhir");
  if (!body) return;
  const latest = [...DAILY_DATA].sort((a, b) => (a.tgl < b.tgl ? 1 : -1)).slice(0, 10);
  body.innerHTML = latest.map(d => `<tr>
      <td class="text-nowrap"><span class="font-mono text-secondary">${d.tgl}</span><div class="small text-secondary">${d.hari} · ${escapeHtml(d.st)}</div></td>
      <td class="text-end fw-semibold tabular-nums">${formatRp(d.omz)}</td>
      <td class="text-end text-nowrap">
        <button type="button" class="btn btn-sm btn-light border btn-ubah" data-tgl="${d.tgl}" aria-label="Ubah data ${d.tgl}" title="Ubah"><i class="bi bi-pencil"></i></button>
        <button type="button" class="btn btn-sm btn-outline-danger btn-hapus" data-tgl="${d.tgl}" aria-label="Hapus data ${d.tgl}" title="Hapus"><i class="bi bi-trash"></i></button>
      </td>
    </tr>`).join("");
}

function initInputForm(enabled) {
  const nav = $("navInput");
  if (!$("formHarian")) return;
  if (!enabled) {
    if (nav) {
      nav.disabled = true;
      nav.title = "Input data membutuhkan XAMPP (Apache & MySQL)";
      nav.classList.add("opacity-50");
    }
    return;
  }

  renderKaryawanInputs();
  resetForm();
  renderInputTerakhir();

  $("formHarian").addEventListener("submit", submitHarian);
  $("btnKosongkan").addEventListener("click", () => { resetForm(); $("inputAlert").className = "alert d-none small"; });
  $("inStatus").addEventListener("change", applyStatusLock);
  $("btnTambahBaris").addEventListener("click", () => addPengeluaranRow());
  $("rowsPengeluaran").addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-hapus-baris");
    if (btn) btn.closest(".pengeluaran-row").remove();
  });
  $("inKaryawan").addEventListener("change", (e) => {
    if (!e.target.classList.contains("in-off-cek")) return;
    document.querySelector(`.in-off-jenis[data-nama="${e.target.value}"]`).disabled = !e.target.checked;
  });
  $("tableInputTerakhir").addEventListener("click", (e) => {
    const ubah = e.target.closest(".btn-ubah");
    const hapus = e.target.closest(".btn-hapus");
    if (ubah) loadIntoForm(ubah.dataset.tgl);
    if (hapus) hapusHarian(hapus.dataset.tgl);
  });
}

if (typeof window !== "undefined") {
  window.initInputForm = initInputForm;
  window.renderInputTerakhir = renderInputTerakhir;
}
