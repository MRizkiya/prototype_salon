// Run: node tests/seed.test.js
const assert = require("node:assert/strict");
const { buildSeedSql, seedRows, sqlStr } = require("../db/build-seed.js");

const { harian, transaksi } = seedRows();
assert.equal(harian.length, 242);
assert.equal(transaksi.length, 595);
assert.equal(harian.reduce((a, h) => a + h.omzet, 0), 104984500);
assert.equal(transaksi.filter(t => t.kelompok === "Biaya Operasional (OPEX)").reduce((a, t) => a + t.kredit, 0), 52676700);
assert.equal(sqlStr("O'Brien\\"), "'O\\'Brien\\\\'");
assert.equal(sqlStr(null), "NULL");

const sql = buildSeedSql();
assert.equal((sql.match(/^\('\d{4}-\d{2}-\d{2}', '(Buka|Buka \(Nihil Omzet\)|Libur \/ Tutup)'/gm) || []).length, 242);
assert.equal((sql.match(/^\(NULL, '\d{4}-/gm) || []).length, 595);
assert.ok(sql.startsWith("USE salon_sri_ratu;"));
console.log("seed tests OK");
