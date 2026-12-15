/**
 * Forecast Module - Peramalan Omzet Mingguan (port dari notebook
 * modeling_forcasting/ipynb/Forecasting_Omzet_Mingguan_Salon_Sri_Ratu_Proper.ipynb).
 *
 * Alur sama dengan notebook: agregasi mingguan W-SUN, target rata_buka (omzet per hari buka),
 * backtest expanding-window (min. 12 minggu latih), juara = WAPE terendah (lalu MAE),
 * interval 80% = kuantil 0,8 |error| backtest juara pada minggu normal (non-Lebaran).
 * Model Ridge/Huber/RandomForest/ExtraTrees/GradientBoosting dari notebook tidak dibawa ke web.
 */

const MIN_TRAIN_WEEKS = 12;
const MIN_WEEKS_FOR_FORECAST = MIN_TRAIN_WEEKS + 2;
const DAY_MS = 864e5;

// Jendela musim Lebaran (≈ 11 hari sebelum s/d 2 hari sesudah Idul Fitri), sama seperti notebook untuk 2026.
// shortcut: tanggal Idul Fitri 2027+ adalah perkiraan; sesuaikan dengan keputusan pemerintah tiap tahun.
const LEBARAN_WINDOWS = [
  ["2026-03-09", "2026-03-22"], // Idul Fitri 20 Mar 2026 (dipakai notebook)
  ["2027-02-27", "2027-03-12"], // Idul Fitri ± 10 Mar 2027
  ["2028-02-16", "2028-02-29"], // Idul Fitri ± 27 Feb 2028
  ["2029-02-03", "2029-02-16"], // Idul Fitri ± 14 Feb 2029
  ["2030-01-24", "2030-02-06"], // Idul Fitri ± 4 Feb 2030
];

const isoToMs = (iso) => Date.parse(iso + "T00:00:00Z");
const msToIso = (ms) => new Date(ms).toISOString().slice(0, 10);

function isLebaranWeek(weekStart, weekEnd) {
  return LEBARAN_WINDOWS.some(([a, b]) => weekStart <= b && weekEnd >= a);
}

/**
 * Agregasi harian -> mingguan Senin–Minggu.
 * - Minggu tanpa hari buka dibuang (jeda tutup salon tidak dihitung omzet nol).
 * - Minggu pertama dibuang jika datanya tidak 7 hari (data mulai di tengah minggu), seperti notebook.
 */
function weeklySeries(daily) {
  const map = new Map();
  daily.forEach(d => {
    const ms = isoToMs(d.tgl);
    const offset = (new Date(ms).getUTCDay() + 6) % 7;
    const start = msToIso(ms - offset * DAY_MS);
    if (!map.has(start)) map.set(start, { omzet: 0, nBuka: 0, nHari: 0 });
    const w = map.get(start);
    w.omzet += Number(d.omz) || 0;
    w.nHari += 1;
    if (d.st !== "Libur / Tutup") w.nBuka += 1;
  });
  const weeks = [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (weeks.length && weeks[0][1].nHari < 7) weeks.shift();
  return weeks
    .filter(([, w]) => w.nBuka > 0)
    .map(([start, w]) => {
      const weekEnd = msToIso(isoToMs(start) + 6 * DAY_MS);
      return {
        weekStart: start,
        weekEnd,
        omzet: w.omzet,
        nBuka: w.nBuka,
        nHari: w.nHari,
        rata: w.omzet / w.nBuka,
        isLebaran: isLebaranWeek(start, weekEnd),
      };
    });
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Kuantil interpolasi linear (sama dengan numpy.quantile / np.percentile default). */
function quantile(arr, q) {
  const s = [...arr].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/** preprocess_train_series() notebook: winsorize IQR 1,5 (jika >= 6 titik) lalu opsional log1p. */
function preprocess(y, { winsorize = false, log = false } = {}) {
  let out = [...y];
  if (winsorize && out.length >= 6) {
    const q1 = quantile(out, 0.25);
    const q3 = quantile(out, 0.75);
    const upper = q3 + 1.5 * (q3 - q1);
    const lower = Math.max(0, q1 - 1.5 * (q3 - q1));
    out = out.map(v => Math.min(Math.max(v, lower), upper));
  }
  return log ? out.map(v => Math.log1p(Math.max(v, 0))) : out;
}

function range(from, to, step) {
  const out = [];
  for (let i = 0; from + i * step <= to + 1e-9; i++) out.push(Math.round((from + i * step) * 100) / 100);
  return out;
}

/** Simple Exponential Smoothing, alpha dipilih grid berdasarkan SSE one-step. */
function sesForecast(y) {
  if (y.length < 2) return y[y.length - 1];
  let best = { sse: Infinity, level: y[0] };
  range(0.05, 0.95, 0.05).forEach(a => {
    let level = y[0];
    let sse = 0;
    for (let i = 1; i < y.length; i++) {
      const e = y[i] - level;
      sse += e * e;
      level += a * e;
    }
    if (sse < best.sse) best = { sse, level };
  });
  return best.level;
}

/** Holt dengan damped trend, (alpha, beta, phi) dipilih grid berdasarkan SSE one-step. */
function holtDampedForecast(y) {
  if (y.length < 3) return y[y.length - 1];
  let best = { sse: Infinity, fc: y[y.length - 1] };
  range(0.1, 0.9, 0.1).forEach(a => {
    [0.05, 0.1, 0.2, 0.3].forEach(b => {
      [0.8, 0.9, 0.98].forEach(phi => {
        let l = y[0];
        let t = y[1] - y[0];
        let sse = 0;
        for (let i = 1; i < y.length; i++) {
          const pred = l + phi * t;
          sse += (y[i] - pred) ** 2;
          const lNew = a * y[i] + (1 - a) * pred;
          t = b * (lNew - l) + (1 - b) * phi * t;
          l = lNew;
        }
        if (sse < best.sse) best = { sse, fc: l + phi * t };
      });
    });
  });
  return best.fc;
}

/** ARIMA(1,1,0) tanpa konstanta, phi dari least squares pada selisih. */
function arima110Forecast(y) {
  const d = y.slice(1).map((v, i) => v - y[i]);
  if (d.length < 2) return y[y.length - 1];
  let num = 0;
  let den = 0;
  for (let i = 1; i < d.length; i++) { num += d[i] * d[i - 1]; den += d[i - 1] ** 2; }
  const phi = den > 0 ? num / den : 0;
  return y[y.length - 1] + phi * d[d.length - 1];
}

/**
 * Regresi dengan galat AR(1): y_t = c + b*x_t + u_t, u_t = phi*u_{t-1} + e_t
 * (setara SARIMAX(1,0,0), trend="c", exog). Conditional least squares:
 * phi dicari grid, (c, b) dengan OLS pada y_t - phi*y_{t-1} = c(1-phi) + b(x_t - phi*x_{t-1}).
 */
function fitArx1(y, x) {
  const hasX = x.some(v => v !== x[0]);
  let best = null;
  for (let k = -99; k <= 99; k++) {
    const phi = k / 100;
    const ys = [];
    const xs = [];
    for (let t = 1; t < y.length; t++) {
      ys.push(y[t] - phi * y[t - 1]);
      xs.push(x[t] - phi * x[t - 1]);
    }
    let a;
    let b = 0;
    if (hasX) {
      const mx = mean(xs);
      const my = mean(ys);
      const sxx = xs.reduce((s, v) => s + (v - mx) ** 2, 0);
      b = sxx > 0 ? xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0) / sxx : 0;
      a = my - b * mx;
    } else {
      a = mean(ys);
    }
    const sse = ys.reduce((s, v, i) => s + (v - a - b * xs[i]) ** 2, 0);
    if (!best || sse < best.sse) best = { sse, phi, beta: b, c: Math.abs(1 - phi) > 1e-9 ? a / (1 - phi) : a };
  }
  return best;
}

function sarimaxLebaranForecast(y, x, xNext) {
  if (y.length < 3) return y[y.length - 1];
  const { phi, beta, c } = fitArx1(y, x);
  const uLast = y[y.length - 1] - c - beta * x[x.length - 1];
  return c + beta * xNext + phi * uLast;
}

/**
 * Model: (train: minggu[], next: {isLebaran}) => prediksi rata_buka (Rp).
 * Nama dan preprocessing mengikuti notebook.
 */
const expm1Pos = (v) => Math.max(0, Math.expm1(v));
const rataOf = (train) => train.map(w => w.rata);
const FORECAST_MODELS = {
  "Naive": (tr) => tr[tr.length - 1].rata,
  "MA 4 Minggu (Winsor)": (tr) => mean(preprocess(rataOf(tr), { winsorize: true }).slice(-4)),
  "MA 8 Minggu (Winsor)": (tr) => mean(preprocess(rataOf(tr), { winsorize: true }).slice(-8)),
  "Median 4 Minggu": (tr) => median(rataOf(tr).slice(-4)),
  "Median 8 Minggu": (tr) => median(rataOf(tr).slice(-8)),
  "SES (Winsor+Log)": (tr) => expm1Pos(sesForecast(preprocess(rataOf(tr), { winsorize: true, log: true }))),
  "Holt Damped (Winsor+Log)": (tr) => expm1Pos(holtDampedForecast(preprocess(rataOf(tr), { winsorize: true, log: true }))),
  "ARIMA(1,1,0) (Winsor+Log)": (tr) => expm1Pos(arima110Forecast(preprocess(rataOf(tr), { winsorize: true, log: true }))),
  "SARIMAX(1,0,0)+Lebaran (Log)": (tr, next) => expm1Pos(sarimaxLebaranForecast(
    preprocess(rataOf(tr), { log: true }),
    tr.map(w => (w.isLebaran ? 1 : 0)),
    next.isLebaran ? 1 : 0
  )),
};

/** Backtest expanding-window: latih minggu 0..t-1, prediksi total omzet minggu t. */
function backtest(weeks, modelFn, minTrain = MIN_TRAIN_WEEKS) {
  const rows = [];
  for (let t = minTrain; t < weeks.length; t++) {
    const rata = Math.max(0, modelFn(weeks.slice(0, t), weeks[t]));
    rows.push({
      weekEnd: weeks[t].weekEnd,
      isLebaran: weeks[t].isLebaran,
      yTrue: weeks[t].omzet,
      yPred: rata * weeks[t].nBuka,
    });
  }
  return rows;
}

function wape(rows) {
  const err = rows.reduce((a, r) => a + Math.abs(r.yPred - r.yTrue), 0);
  const tot = rows.reduce((a, r) => a + Math.abs(r.yTrue), 0);
  return tot > 0 ? (err / tot) * 100 : Infinity;
}

const mae = (rows) => mean(rows.map(r => Math.abs(r.yPred - r.yTrue)));

function runForecast(daily) {
  const weeks = weeklySeries(daily);
  // Minggu terakhir yang belum 7 hari = minggu berjalan: bukan riwayat, melainkan target forecast (seperti notebook membuang minggu parsial).
  const inProgress = weeks.length && weeks[weeks.length - 1].nHari < 7 ? weeks.pop() : null;
  if (weeks.length < MIN_WEEKS_FOR_FORECAST) return { status: "insufficient", weeks };

  const lastEnd = isoToMs(weeks[weeks.length - 1].weekEnd);
  const targetStart = inProgress ? inProgress.weekStart : msToIso(lastEnd + DAY_MS);
  const targetEnd = inProgress ? inProgress.weekEnd : msToIso(lastEnd + 7 * DAY_MS);
  const nextWeek = { isLebaran: isLebaranWeek(targetStart, targetEnd) };

  const results = {};
  Object.entries(FORECAST_MODELS).forEach(([name, fn]) => {
    const rows = backtest(weeks, fn);
    results[name] = { rows, wape: wape(rows), mae: mae(rows), next: fn(weeks, nextWeek) };
  });

  const byScore = (a, b) => results[a].wape - results[b].wape || results[a].mae - results[b].mae;
  const top3 = Object.keys(results).sort(byScore).slice(0, 3);
  const ensRows = results[top3[0]].rows.map((r, i) => ({
    ...r,
    yPred: median(top3.map(m => results[m].rows[i].yPred)),
  }));
  results["Ensemble Median Top-3"] = {
    rows: ensRows,
    wape: wape(ensRows),
    mae: mae(ensRows),
    next: median(top3.map(m => results[m].next)),
    members: top3,
  };

  const leaderboard = Object.keys(results).sort(byScore).map(model => ({ model, wape: results[model].wape, mae: results[model].mae }));
  const champion = leaderboard[0].model;
  const champ = results[champion];
  const normalRows = champ.rows.filter(r => !r.isLebaran);
  const q80 = quantile((normalRows.length ? normalRows : champ.rows).map(r => Math.abs(r.yPred - r.yTrue)), 0.8);

  const scenarios = {};
  [5, 6, 7].forEach(n => {
    const point = champ.next * n;
    scenarios[n] = { point, lo: Math.max(0, point - q80), hi: point + q80 };
  });

  return {
    status: "ok",
    weeks,
    champion,
    ensembleMembers: top3,
    wape: champ.wape,
    leaderboard,
    backtestRows: champ.rows,
    rataNext: champ.next,
    q80,
    targetStart,
    targetEnd,
    targetIsLebaran: nextWeek.isLebaran,
    targetInProgress: Boolean(inProgress),
    scenarios,
  };
}

const FORECAST_API = { weeklySeries, isLebaranWeek, sesForecast, holtDampedForecast, arima110Forecast, fitArx1, FORECAST_MODELS, backtest, wape, quantile, runForecast, MIN_TRAIN_WEEKS };
if (typeof window !== "undefined") Object.assign(window, FORECAST_API);
if (typeof module !== "undefined" && module.exports) module.exports = FORECAST_API;
