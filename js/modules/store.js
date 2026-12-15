/**
 * Store Module - Memuat data dari API (MySQL) ke DAILY_DATA / DETAIL_DATA.
 * Jika API tidak bisa dihubungi, memakai data statis lama (mode baca saja).
 */

const HARI_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function dateParts(tgl) {
  const day = Number(tgl.slice(8, 10));
  return {
    bln: tgl.slice(0, 7),
    hari: HARI_ID[new Date(tgl + "T00:00:00Z").getUTCDay()],
    per: day <= 10 ? "Periode 1 (Tgl 1-10)" : day <= 20 ? "Periode 2 (Tgl 11-20)" : "Periode 3 (Tgl 21-Akhir)",
  };
}

const num = (v) => Number(v) || 0;
const pick = (row, apiKey, oldKey) => (row[apiKey] !== undefined ? row[apiKey] : row[oldKey]);
const saldoOf = (v) => (v === null || v === undefined || v === "" ? "" : String(v));

function normalizeDaily(row) {
  const omz = num(pick(row, "omzet", "omz"));
  const opex = num(row.opex);
  const qris = num(row.qris);
  const tf = num(row.tf);
  return {
    tgl: row.tgl,
    ...dateParts(row.tgl),
    st: pick(row, "status", "st"),
    omz, opex, laba: omz - opex, qris, tf,
    keluar: opex + qris + tf,
    saldo: saldoOf(row.saldo),
    off: pick(row, "kapster_off", "off") || "",
    ket: pick(row, "keterangan", "ket") || "",
  };
}

function normalizeDetail(row) {
  return {
    tgl: row.tgl,
    ...dateParts(row.tgl),
    ket: pick(row, "keterangan", "ket") || "",
    kat: pick(row, "kategori", "kat") || "",
    kel: pick(row, "kelompok", "kel") || "",
    d: num(pick(row, "debit", "d")),
    k: num(pick(row, "kredit", "k")),
    s: saldoOf(pick(row, "saldo", "s")),
    off: pick(row, "kapster_off", "off") || "",
  };
}

function monthLabel(key) {
  return `${BULAN_ID[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
}

function replaceAll(target, rows) {
  target.length = 0;
  target.push(...rows);
}

async function loadData() {
  try {
    if (location.protocol === "file:") throw new Error("dibuka sebagai file, API tidak tersedia");
    const res = await fetch("api/data.php", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    replaceAll(DAILY_DATA, json.harian.map(normalizeDaily));
    replaceAll(DETAIL_DATA, json.transaksi.map(normalizeDetail));
    window.DATA_SOURCE = "api";
  } catch (err) {
    console.warn("API tidak tersedia, memakai data statis:", err);
    replaceAll(DAILY_DATA, DAILY_DATA.map(normalizeDaily));
    replaceAll(DETAIL_DATA, DETAIL_DATA.map(normalizeDetail));
    window.DATA_SOURCE = "static";
  }
  return { source: window.DATA_SOURCE };
}

if (typeof window !== "undefined") {
  Object.assign(window, { HARI_ID, BULAN_ID, normalizeDaily, normalizeDetail, monthLabel, loadData });
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { HARI_ID, BULAN_ID, normalizeDaily, normalizeDetail, monthLabel, loadData };
}
