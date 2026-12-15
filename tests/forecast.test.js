// Run: node tests/forecast.test.js
const assert = require("node:assert/strict");
const F = require("../js/modules/forecast.js");
const { DAILY_DATA } = require("../js/data/dailyData.js");

function days(startIso, n, omz, st = "Buka") {
  const out = [];
  const t = new Date(startIso + "T00:00:00Z");
  for (let i = 0; i < n; i++) {
    out.push({ tgl: new Date(t.getTime() + i * 864e5).toISOString().slice(0, 10), st, omz });
  }
  return out;
}

// weekly aggregation
{
  const d = days("2026-01-05", 7, 100);
  d[2] = { tgl: "2026-01-07", st: "Libur / Tutup", omz: 0 };
  assert.deepEqual(F.weeklySeries(d), [
    { weekStart: "2026-01-05", weekEnd: "2026-01-11", omzet: 600, nBuka: 6, nHari: 7, rata: 100, isLebaran: false },
  ]);
}

// gap weeks skipped
{
  const d = [...days("2026-08-24", 7, 100), ...days("2027-01-04", 7, 200)];
  const w = F.weeklySeries(d);
  assert.equal(w.length, 2);
  assert.deepEqual(w.map(x => x.weekEnd), ["2026-08-30", "2027-01-10"]);
}

// closed-only week is dropped too
{
  const d = [...days("2026-08-24", 7, 100), ...days("2026-08-31", 7, 0, "Libur / Tutup")];
  assert.equal(F.weeklySeries(d).length, 1);
}

// first week dropped when data starts mid-week (notebook: partial week)
{
  const d = [...days("2026-01-01", 4, 100), ...days("2026-01-05", 7, 100)];
  assert.deepEqual(F.weeklySeries(d).map(w => w.weekEnd), ["2026-01-11"]);
}

// last incomplete week (in progress) is not history; it becomes the forecast target
{
  const base = [];
  for (let k = 0; k < 14; k++) base.push(...days(new Date(Date.UTC(2026, 0, 5 + 7 * k)).toISOString().slice(0, 10), 7, 100));
  const r = F.runForecast([...base, ...days("2026-04-13", 1, 5)]);
  assert.equal(r.weeks.length, 14);
  assert.equal(r.targetStart, "2026-04-13");
  assert.equal(r.targetEnd, "2026-04-19");
}

// lebaran flag from calendar windows
{
  const w = F.weeklySeries(days("2026-03-02", 21, 100));
  assert.deepEqual(w.map(x => x.isLebaran), [false, true, true]);
  assert.equal(F.isLebaranWeek("2027-03-01", "2027-03-07"), true);
}

// sarimax recovers AR(1) + dummy structure
{
  const x = [0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const u = [0.4];
  for (let i = 1; i < x.length; i++) u.push(0.5 * u[i - 1]); // tanpa derau: solusi pasti
  const y = u.map((v, i) => 13 + 0.8 * x[i] + v);
  const fit = F.fitArx1(y, x);
  assert.ok(Math.abs(fit.beta - 0.8) < 1e-6 && Math.abs(fit.phi - 0.5) < 1e-9 && Math.abs(fit.c - 13) < 1e-6, JSON.stringify(fit));
}

// ses constant
assert.ok(Math.abs(F.sesForecast([5, 5, 5, 5]) - 5) < 1e-9);

// holt linear
{
  const p = F.holtDampedForecast([1, 2, 3, 4, 5, 6]);
  assert.ok(p > 6 && p < 7, "holt " + p);
}

// quantile (numpy linear)
assert.ok(Math.abs(F.quantile([1, 2, 3, 4, 5], 0.8) - 4.2) < 1e-12);
assert.equal(F.quantile([3, 1, 2], 0.5), 2);

// insufficient: 13 operational weeks
{
  const r = F.runForecast(days("2026-01-05", 13 * 7, 100));
  assert.equal(r.status, "insufficient");
}

// ok on real data
{
  const r = F.runForecast(DAILY_DATA);
  assert.equal(r.status, "ok");
  assert.equal(r.targetStart, "2026-08-31");
  assert.equal(r.targetEnd, "2026-09-06");
  const s = r.scenarios[6];
  assert.ok(s.lo <= s.point && s.point <= s.hi, JSON.stringify(s));
  assert.ok(r.scenarios[5].point < s.point && s.point < r.scenarios[7].point);
  assert.equal(r.weeks.length, 34); // notebook: 34 minggu penuh
  const lb = Object.fromEntries(r.leaderboard.map(m => [m.model, m.wape]));
  // Model deterministik harus sama persis dengan leaderboard notebook (2 desimal)
  const exact = { "Naive": 36.76, "MA 4 Minggu (Winsor)": 36.58, "MA 8 Minggu (Winsor)": 33.12, "Median 4 Minggu": 36.99, "Median 8 Minggu": 27.82 };
  Object.entries(exact).forEach(([m, w]) => assert.equal(Math.round(lb[m] * 100) / 100, w, m + " " + lb[m]));
  // SARIMAX: notebook WAPE 26,90%, juara, rata_buka berikutnya Rp390.092
  assert.ok(Math.abs(lb["SARIMAX(1,0,0)+Lebaran (Log)"] - 26.9) < 1.0, "sarimax " + lb["SARIMAX(1,0,0)+Lebaran (Log)"]);
  assert.equal(r.champion, "SARIMAX(1,0,0)+Lebaran (Log)");
  assert.ok(Math.abs(r.rataNext / 390092 - 1) < 0.03, "rataNext " + r.rataNext);
  assert.ok(Math.abs(r.q80 / 1223339 - 1) < 0.10, "q80 " + r.q80);
  console.log("champion:", r.champion, "WAPE", r.wape.toFixed(2) + "%", "rata", Math.round(r.rataNext), "q80", Math.round(r.q80), "6 hari:", Math.round(s.point), Math.round(s.lo), Math.round(s.hi));
  console.log(r.leaderboard.map(m => `${m.model} ${m.wape.toFixed(2)}`).join(" | "));
}

console.log("forecast tests OK");
