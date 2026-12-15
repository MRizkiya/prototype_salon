/**
 * Cash Optimizer Module
 * Calculates safe cash drawer buffer and withdrawal limit for owner
 */

function updateCashOptimizer() {
  const saldoInput = document.getElementById("inputSaldoLaci");
  const faseInput = document.getElementById("inputTanggalSekarang");
  const checkBelanja = document.getElementById("checkBelanjaBahan");

  const saldo = Number(saldoInput ? saldoInput.value : 0) || 0;
  const fase = faseInput ? faseInput.value : "tengah";
  const adaBelanja = checkBelanja ? checkBelanja.checked : false;

  let buffer = 300000; // default untuk token listrik (~204rb) + operasional harian
  let alasan = "Cadangan kas disiapkan untuk pembelian Token Listrik (~Rp204.000) dan kembalian/lembur harian.";

  if (fase === "awal") {
    buffer = 1800000;
    alasan = "Periode awal bulan (1–8): Prioritas likuiditas untuk Gaji Mona (~Rp1,8 Jt), Gaji Ayu (~Rp1,5 Jt), & Token Listrik.";
  } else if (fase === "akhir") {
    buffer = 1200000;
    alasan = "Periode akhir bulan (20–31): Prioritas likuiditas untuk Gaji Tiara (~Rp1,5 Jt) serta tagihan PDAM & Wifi (~Rp450rb).";
  }

  if (adaBelanja) {
    buffer += 250000;
    alasan += " Ditambah alokasi Rp250.000 untuk belanja bahan salon / COD paket.";
  }

  const batasAman = Math.max(0, saldo - buffer);
  const ratio = buffer > 0 ? (saldo / buffer) : 1;
  const ratioPct = Math.min(100, Math.round(ratio * 100));

  const bufferEl = document.getElementById("calcBufferWajib");
  const batasEl = document.getElementById("calcBatasTarik");
  const alasanEl = document.getElementById("calcAlasan");
  const meterFill = document.getElementById("calcMeterFill");
  const meterStatus = document.getElementById("calcMeterStatus");

  if (bufferEl) bufferEl.textContent = formatRp(buffer);
  if (batasEl) batasEl.textContent = formatRp(batasAman);
  if (alasanEl) {
    alasanEl.textContent = batasAman > 0
      ? `Likuiditas Memadai: Pemilik dapat menarik maksimal ${formatRp(batasAman)} via QRIS/Transfer. (${alasan})`
      : `Peringatan Likuiditas: Saldo laci saat ini (${formatRp(saldo)}) berada di bawah cadangan aman (${formatRp(buffer)}). Tunda penarikan ke Owner agar salon tidak mengalami defisit kas. (${alasan})`;
  }

  if (meterFill) {
    meterFill.style.width = `${ratioPct}%`;
    if (ratio >= 1) {
      meterFill.className = "cash-meter-fill bg-success";
    } else if (ratio >= 0.7) {
      meterFill.className = "cash-meter-fill bg-warning";
    } else {
      meterFill.className = "cash-meter-fill bg-danger";
    }
  }

  if (meterStatus) {
    if (ratio >= 1) {
      meterStatus.className = "badge bg-success-subtle text-success border border-success-subtle";
      meterStatus.textContent = "Status: Likuiditas Aman";
    } else if (ratio >= 0.7) {
      meterStatus.className = "badge bg-warning-subtle text-warning-emphasis border border-warning-subtle";
      meterStatus.textContent = "Status: Waspada Kas";
    } else {
      meterStatus.className = "badge bg-danger-subtle text-danger border border-danger-subtle";
      meterStatus.textContent = "Status: Kas Kritis";
    }
  }
}

if (typeof window !== "undefined") {
  window.updateCashOptimizer = updateCashOptimizer;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { updateCashOptimizer };
}
