// Membuat db/seed.sql dari data statis Jan–Agu 2026. Run: node db/build-seed.js
const fs = require("fs");
const path = require("path");
const { DAILY_DATA } = require("../js/data/dailyData.js");
const { DETAIL_DATA } = require("../js/data/detailData.js");

const nullIfEmpty = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

function sqlStr(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  return "'" + String(v).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
}

function seedRows() {
  return {
    harian: DAILY_DATA.map(d => ({
      tgl: d.tgl, status: d.st, omzet: d.omz, opex: d.opex, qris: d.qris, tf: d.tf,
      saldo: nullIfEmpty(d.saldo), kapster_off: d.off || "", keterangan: d.ket || "",
    })),
    transaksi: DETAIL_DATA.map(r => ({
      tgl: r.tgl, keterangan: r.ket, kategori: r.kat, kelompok: r.kel, debit: r.d, kredit: r.k,
      saldo: nullIfEmpty(r.s), kapster_off: r.off || "",
    })),
  };
}

function buildSeedSql() {
  const { harian, transaksi } = seedRows();
  const h = harian.map(r => "(" + [r.tgl, r.status, r.omzet, r.opex, r.qris, r.tf, r.saldo, r.kapster_off, r.keterangan].map(sqlStr).join(", ") + ")");
  const t = transaksi.map(r => "(" + ["NULL", ...[r.tgl, r.keterangan, r.kategori, r.kelompok, r.debit, r.kredit, r.saldo, r.kapster_off].map(sqlStr)].join(", ") + ")");
  return [
    "USE salon_sri_ratu;",
    "START TRANSACTION;",
    "INSERT INTO harian (tgl, status, omzet, opex, qris, tf, saldo, kapster_off, keterangan) VALUES",
    h.join(",\n") + ";",
    "INSERT INTO transaksi (id, tgl, keterangan, kategori, kelompok, debit, kredit, saldo, kapster_off) VALUES",
    t.join(",\n") + ";",
    "COMMIT;",
    "",
  ].join("\n");
}

if (require.main === module) {
  fs.writeFileSync(path.join(__dirname, "seed.sql"), buildSeedSql(), "utf8");
  console.log("db/seed.sql ditulis");
}

module.exports = { buildSeedSql, seedRows, sqlStr };
