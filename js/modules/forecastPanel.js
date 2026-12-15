/**
 * Forecast Panel - Kartu prediksi omzet minggu depan di Dashboard.
 * Memakai seluruh DAILY_DATA (tidak ikut filter bulan).
 */

const BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
let chartForecastInstance = null;
let lastForecast = null;

function shortDate(iso, withYear = false) {
  const s = `${Number(iso.slice(8, 10))} ${BULAN_SINGKAT[Number(iso.slice(5, 7)) - 1]}`;
  return withYear ? `${s} ${iso.slice(0, 4)}` : s;
}

function weekRangeLabel(start, end) {
  return start.slice(0, 4) === end.slice(0, 4)
    ? `${shortDate(start)} – ${shortDate(end, true)}`
    : `${shortDate(start, true)} – ${shortDate(end, true)}`;
}

function selectedDays() {
  const el = document.querySelector('input[name="forecastDays"]:checked');
  return el ? Number(el.value) : 6;
}

function updateForecastNumbers() {
  if (!lastForecast || lastForecast.status !== "ok") return;
  const s = lastForecast.scenarios[selectedDays()];
  document.getElementById("forecastPoint").textContent = formatRp(s.point);
  document.getElementById("forecastRange").textContent = `Rentang 80%: ${formatRp(s.lo)} – ${formatRp(s.hi)}`;
  if (chartForecastInstance) {
    const n = chartForecastInstance.data.labels.length - 1;
    chartForecastInstance.data.datasets[2].data[n] = s.point;
    chartForecastInstance.data.datasets[3].data[n] = [s.lo, s.hi];
    chartForecastInstance.update();
  }
}

function renderForecastPanel() {
  const card = document.getElementById("cardForecast");
  if (!card) return;
  const r = runForecast(DAILY_DATA);
  lastForecast = r;

  const ok = r.status === "ok";
  document.getElementById("forecastEmpty").classList.toggle("d-none", ok);
  document.getElementById("forecastBody").classList.toggle("d-none", !ok);
  document.getElementById("forecastDaysGroup").classList.toggle("d-none", !ok);
  if (!ok) {
    document.getElementById("forecastTitle").textContent = "Forecast Omzet Mingguan";
    document.getElementById("forecastBasis").textContent = "";
    return;
  }

  const lastWeek = r.weeks[r.weeks.length - 1];
  const notes = [r.targetInProgress ? "minggu berjalan" : "", r.targetIsLebaran ? "musim Lebaran" : ""].filter(Boolean).join(", ");
  document.getElementById("forecastTitle").textContent =
    `Forecast Omzet Minggu ${weekRangeLabel(r.targetStart, r.targetEnd)}${notes ? ` (${notes})` : ""}`;
  document.getElementById("forecastBasis").textContent =
    `Dihitung dari ${r.weeks.length} minggu operasional, terakhir ${weekRangeLabel(lastWeek.weekStart, lastWeek.weekEnd)}. Minggu saat salon tutup tidak dihitung.`;
  document.getElementById("forecastModel").textContent =
    `Model: ${r.champion} · akurasi uji WAPE ${r.wape.toFixed(1).replace(".", ",")}%`;

  // Grafik: aktual per minggu, prediksi uji (backtest), titik forecast + rentang 80%
  const labels = [...r.weeks.map(w => shortDate(w.weekEnd)), shortDate(r.targetEnd)];
  const n = labels.length - 1;
  const predByWeek = new Map(r.backtestRows.map(b => [b.weekEnd, b.yPred]));
  const actual = [...r.weeks.map(w => w.omzet), null];
  const backtestLine = [...r.weeks.map(w => predByWeek.get(w.weekEnd) ?? null), null];
  const point = labels.map((_, i) => (i === n ? 0 : null));
  const band = labels.map((_, i) => (i === n ? [0, 0] : null));

  const canvas = document.getElementById("chartForecast");
  if (chartForecastInstance) chartForecastInstance.destroy();
  chartForecastInstance = new Chart(canvas.getContext("2d"), {
    data: {
      labels,
      datasets: [
        { type: "line", label: "Omzet Aktual", data: actual, borderColor: "#0f172a", backgroundColor: "#0f172a", borderWidth: 2, pointRadius: 2, tension: 0.2 },
        { type: "line", label: "Prediksi Uji", data: backtestLine, borderColor: "#be185d", backgroundColor: "#be185d", borderWidth: 1.5, borderDash: [5, 4], pointRadius: 0, tension: 0.2 },
        { type: "line", label: "Forecast", data: point, borderColor: "#4f46e5", backgroundColor: "#4f46e5", pointRadius: 6, pointHoverRadius: 7, showLine: false },
        { type: "bar", label: "Rentang 80%", data: band, backgroundColor: "rgba(79, 70, 229, 0.18)", borderRadius: 4, maxBarThickness: 18 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { position: "bottom", labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, pointStyle: "circle", font: { size: 11 } } },
        tooltip: {
          filter: (item) => item.raw !== null,
          callbacks: {
            label: (ctx) => Array.isArray(ctx.raw)
              ? ` ${ctx.dataset.label}: ${formatRp(ctx.raw[0])} – ${formatRp(ctx.raw[1])}`
              : ` ${ctx.dataset.label}: ${formatRp(ctx.raw)}`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { maxTicksLimit: 12, font: { size: 10 } } },
        y: {
          beginAtZero: true,
          grid: { color: "rgba(226, 232, 240, 0.6)" },
          border: { display: false },
          ticks: { callback: (v) => "Rp" + (v / 1000000).toFixed(1) + " Jt", font: { size: 10 } },
        },
      },
    },
  });
  updateForecastNumbers();
}

document.addEventListener("change", (e) => {
  if (e.target && e.target.name === "forecastDays") updateForecastNumbers();
});

if (typeof window !== "undefined") {
  window.renderForecastPanel = renderForecastPanel;
}
