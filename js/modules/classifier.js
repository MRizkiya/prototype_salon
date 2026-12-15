/**
 * Rule-Based Text Classifier Module
 * Automatically categorizes cash book entries and separates OPEX from Owner Withdrawals
 */

function classifyTransaction(ket, pos) {
  const k = (ket || "").toLowerCase().trim();
  let kat = "";
  let kel = "";
  let badgeClass = "";
  let badgeText = "";

  if (pos === "D") {
    kat = "Pendapatan Layanan Salon";
    kel = "Pendapatan Kotor (Omzet)";
    badgeClass = "bg-emerald-50 text-emerald-800 border-emerald-200";
    badgeText = "Omzet Masuk (+)";
  } else {
    if (k.includes("qris") || k.includes("qr.") || k.includes("tarik tunai")) {
      kat = "Setoran ke Owner (QRIS)";
      kel = "Penarikan Owner / Non-OPEX (Prive)";
      badgeClass = "bg-amber-50 text-amber-800 border-amber-200";
      badgeText = "Bukan Beban Salon";
    } else if (
      (k.includes("tf") || k.includes("mbak")) &&
      !k.includes("mona") &&
      !k.includes("ayu") &&
      !k.includes("tiara") &&
      !k.includes("reka") &&
      !k.includes("weldone") &&
      !k.includes("pipin")
    ) {
      kat = "Setoran Tunai/Transfer ke Owner";
      kel = "Penarikan Owner / Non-OPEX (Prive)";
      badgeClass = "bg-amber-50 text-amber-800 border-amber-200";
      badgeText = "Bukan Beban Salon";
    } else if (["gaji", "gj", "g.", "lembur", "l.", "bonus", "mona", "ayu", "tiara", "reka", "mitha", "iyah"].some(x => k.includes(x))) {
      kat = "Gaji, Lembur & Kasbon Staf";
      kel = "Biaya Operasional Riil (OPEX)";
      badgeClass = "bg-rose-50 text-rose-800 border-rose-200";
      badgeText = "Beban Tenaga Kerja";
    } else if (["token", "pdam", "wifi", "gas", "sampah", "tv"].some(x => k.includes(x))) {
      kat = "Utilitas (Listrik, Air, Wifi, Gas)";
      kel = "Biaya Operasional Riil (OPEX)";
      badgeClass = "bg-sky-50 text-sky-800 border-sky-200";
      badgeText = "Beban Utilitas Tetap";
    } else if (["servis", "perbaikan", "lampu", "colokan", "gunting", "kasur", "spanduk"].some(x => k.includes(x))) {
      kat = "Servis Alat & Perlengkapan Salon";
      kel = "Biaya Operasional Riil (OPEX)";
      badgeClass = "bg-purple-50 text-purple-800 border-purple-200";
      badgeText = "Pemeliharaan Salon";
    } else {
      kat = "Belanja Bahan Salon & Operasional Umum";
      kel = "Biaya Operasional Riil (OPEX)";
      badgeClass = "bg-indigo-50 text-indigo-800 border-indigo-200";
      badgeText = "Bahan & Perlengkapan";
    }
  }

  return { kat, kel, badgeClass, badgeText };
}

function runSimClassifier() {
  const ketInput = document.getElementById("simKet");
  const posInput = document.getElementById("simPosisi");
  const resultBox = document.getElementById("simResultBox");

  const ket = ketInput ? ketInput.value.trim() : "";
  const pos = posInput ? posInput.value : "K";

  const { kat, kel, badgeClass, badgeText } = classifyTransaction(ket, pos);

  if (resultBox) {
    resultBox.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
        <div>
          <span class="text-xs uppercase tracking-wider font-semibold text-slate-400">Entri Terdeteksi:</span>
          <div class="text-sm font-semibold text-slate-900 mt-0.5">
            "${ket || "(Kosong)"}" <span class="text-xs font-normal text-slate-500 font-mono">(Kolom ${pos})</span>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="badge-pill border ${badgeClass}">
            <span class="w-1.5 h-1.5 rounded-full bg-current"></span>
            ${kat}
          </span>
          <span class="badge-pill bg-slate-900 text-white font-medium">
            ${kel}
          </span>
          <span class="text-xs font-medium text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
            ${badgeText}
          </span>
        </div>
      </div>
    `;
  }
}

// Preset chip helper
function setClassifierPreset(text, pos = "K") {
  const ketInput = document.getElementById("simKet");
  const posInput = document.getElementById("simPosisi");
  if (ketInput) ketInput.value = text;
  if (posInput) posInput.value = pos;
  runSimClassifier();
}

if (typeof window !== "undefined") {
  window.classifyTransaction = classifyTransaction;
  window.runSimClassifier = runSimClassifier;
  window.setClassifierPreset = setClassifierPreset;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { classifyTransaction, runSimClassifier, setClassifierPreset };
}
