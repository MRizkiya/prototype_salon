// Run: node tests/store.test.js
const assert = require("node:assert/strict");
const { escapeHtml } = require("../js/utils/formatters.js");
const S = require("../js/modules/store.js");
const { DAILY_DATA } = require("../js/data/dailyData.js");
const { DETAIL_DATA } = require("../js/data/detailData.js");

// month key has year
{
  const r = S.normalizeDaily({ tgl: "2027-01-04", status: "Buka", omzet: "650000", opex: "0", qris: "0", tf: "0", saldo: null, kapster_off: "", keterangan: "" });
  assert.equal(r.bln, "2027-01");
  assert.equal(r.hari, "Senin");
  assert.equal(r.omz, 650000);
  assert.equal(r.laba, 650000);
  assert.equal(r.per, "Periode 1 (Tgl 1-10)");
  assert.equal(r.st, "Buka");
}

// static shape
{
  const r = S.normalizeDaily(DAILY_DATA[3]);
  assert.equal(r.bln, "2026-01");
  assert.equal(r.omz, 510000);
  assert.equal(r.opex, 1525000);
  assert.equal(r.laba, -1015000);
}

// periode
assert.equal(S.normalizeDaily({ tgl: "2026-02-15", st: "Buka", omz: 1 }).per, "Periode 2 (Tgl 11-20)");
assert.equal(S.normalizeDaily({ tgl: "2026-02-28", st: "Buka", omz: 1 }).per, "Periode 3 (Tgl 21-Akhir)");

// detail from API shape
{
  const r = S.normalizeDetail({ tgl: "2027-01-04", keterangan: "listrik", kategori: "Utilitas (Listrik, Air, Wifi, Gas)", kelompok: "Biaya Operasional (OPEX)", debit: "0", kredit: "50000", saldo: null, kapster_off: "Mona (Off)" });
  assert.deepEqual(
    { bln: r.bln, hari: r.hari, ket: r.ket, kel: r.kel, d: r.d, k: r.k, off: r.off },
    { bln: "2027-01", hari: "Senin", ket: "listrik", kel: "Biaya Operasional (OPEX)", d: 0, k: 50000, off: "Mona (Off)" }
  );
}

// monthLabel
assert.equal(S.monthLabel("2026-03"), "Maret 2026");

// escapeHtml
assert.equal(escapeHtml(`<b>"x"&'</b>`), "&lt;b&gt;&quot;x&quot;&amp;&#39;&lt;/b&gt;");

// totals preserved
{
  const n = DAILY_DATA.map(S.normalizeDaily);
  const sum = k => n.reduce((a, d) => a + d[k], 0);
  assert.equal(n.length, 242);
  assert.deepEqual([sum("omz"), sum("opex"), sum("qris"), sum("tf")], [104984500, 52676700, 18664500, 23194000]);
  assert.equal(DETAIL_DATA.map(S.normalizeDetail).length, 595);
}

// trafficStatus (rule ±10% from mean of day averages)
{
  const { trafficStatus } = require("../js/modules/charts.js");
  assert.deepEqual(
    trafficStatus([461485, 342030, 406364, 377636, 430545, 624015, 505059]),
    ["Normal", "Low", "Normal", "Low", "Normal", "High", "High"]
  );
  assert.deepEqual(trafficStatus([0, 100, 100]), ["-", "Normal", "Normal"]);
}

console.log("store tests OK");
