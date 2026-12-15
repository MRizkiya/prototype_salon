/**
 * Charts Module - Modern Financial Visualizations
 * High-end Chart.js styling with clean typography, refined colors, and smooth curves
 */

let chartBulananInstance = null;
let chartKategoriInstance = null;
let chartHarianInstance = null;
let chartHariInstance = null;
let chartPeriodeInstance = null;
let chartKapsterOffInstance = null;

// Global Chart.js Defaults
if (typeof Chart !== "undefined") {
  Chart.defaults.font.family = "'Inter', -apple-system, sans-serif";
  Chart.defaults.color = "#64748b";
  Chart.defaults.plugins.tooltip.backgroundColor = "#0f172a";
  Chart.defaults.plugins.tooltip.titleFont = { family: "'Plus Jakarta Sans', sans-serif", size: 12, weight: "600" };
  Chart.defaults.plugins.tooltip.bodyFont = { family: "'Inter', sans-serif", size: 11, weight: "400" };
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;
  Chart.defaults.plugins.tooltip.boxPadding = 4;
}

/**
 * 1. Tren Bulanan: Omzet Kotor vs Biaya Operasional Riil (OPEX) vs Laba Bersih
 */
function renderChartBulanan(daily) {
  const canvas = document.getElementById("chartBulanan");
  if (!canvas) return;

  const activeMonths = [...new Set(daily.map(d => d.bln))].sort();
  const omzetArr = [];
  const opexArr = [];
  const labaArr = [];

  activeMonths.forEach(m => {
    const sub = daily.filter(d => d.bln === m);
    const o = sub.reduce((a, b) => a + b.omz, 0);
    const x = sub.reduce((a, b) => a + b.opex, 0);
    omzetArr.push(o);
    opexArr.push(x);
    labaArr.push(o - x);
  });

  const catPct = activeMonths.length === 1 ? 0.2 : (activeMonths.length <= 3 ? 0.5 : 0.8);
  const maxBar = activeMonths.length === 1 ? 56 : (activeMonths.length <= 3 ? 42 : 32);

  const ctx = canvas.getContext("2d");
  if (chartBulananInstance) chartBulananInstance.destroy();

  chartBulananInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: activeMonths.map(monthLabel),
      datasets: [
        { label: "Omzet Kotor", data: omzetArr, backgroundColor: "#059669", borderRadius: 6, maxBarThickness: maxBar, categoryPercentage: catPct, barPercentage: 0.95 },
        { label: "Beban Operasional", data: opexArr, backgroundColor: "#e11d48", borderRadius: 6, maxBarThickness: maxBar, categoryPercentage: catPct, barPercentage: 0.95 },
        { label: "Laba Bersih", data: labaArr, backgroundColor: "#4f46e5", borderRadius: 6, maxBarThickness: maxBar, categoryPercentage: catPct, barPercentage: 0.95 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            pointStyle: "circle",
            padding: 18,
            font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: "500" }
          }
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatRp(ctx.raw)}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: "500" }, color: "#475569" }
        },
        y: {
          grid: { color: "rgba(226, 232, 240, 0.6)" },
          border: { display: false },
          ticks: {
            callback: (v) => "Rp" + (v / 1000000).toFixed(1) + " Jt",
            font: { family: "'Inter', sans-serif", size: 11 },
            color: "#64748b"
          }
        }
      }
    }
  });
}

/**
 * 2. Proporsi Aliran Uang Keluar Laci (Kolom K)
 */
function renderChartKategori(detail) {
  const canvas = document.getElementById("chartKategori");
  if (!canvas) return;

  const kreditRows = detail.filter(d => d.k > 0);
  const mapKat = {};
  kreditRows.forEach(r => {
    mapKat[r.kat] = (mapKat[r.kat] || 0) + r.k;
  });
  const entries = Object.entries(mapKat).sort((a, b) => b[1] - a[1]);
  const labels = entries.map(e => e[0]);
  const values = entries.map(e => e[1]);
  const totalK = values.reduce((a, b) => a + b, 0);

  const colors = [
    "#e11d48", "#f59e0b", "#d97706", "#7c3aed", "#0284c7", "#0d9488", "#64748b"
  ];

  const ctx = canvas.getContext("2d");
  if (chartKategoriInstance) chartKategoriInstance.destroy();

  chartKategoriInstance = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: colors.slice(0, labels.length),
        borderWidth: 2,
        borderColor: "#ffffff",
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "70%",
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${formatRp(ctx.raw)} (${((ctx.raw / (totalK || 1)) * 100).toFixed(1)}%)`
          }
        }
      }
    }
  });

  const legendEl = document.getElementById("legendKategori");
  if (legendEl) {
    legendEl.innerHTML = entries.map((e, i) => {
      const pct = totalK > 0 ? ((e[1] / totalK) * 100).toFixed(1) : "0.0";
      return `<div class="d-flex align-items-center justify-content-between py-1.5 border-bottom">
        <span class="d-flex align-items-center gap-2 text-truncate pe-2">
          <span class="d-inline-block rounded-circle flex-shrink-0" style="width: 10px; height: 10px; background:${colors[i % colors.length]}"></span>
          <span class="text-truncate small fw-medium text-secondary">${e[0]}</span>
        </span>
        <span class="small fw-semibold tabular-nums text-dark flex-shrink-0">${formatRp(e[1])} <span class="text-secondary fw-normal">(${pct}%)</span></span>
      </div>`;
    }).join("");
  }
}

/**
 * 3. Daily Time Series: Omzet Harian & Moving Average
 */
function renderChartHarian(daily) {
  const canvas = document.getElementById("chartHarian");
  if (!canvas) return;

  const labels = daily.map(d => d.tgl.slice(5));
  const omz = daily.map(d => d.omz);
  const ma7 = omz.map((_, idx) => {
    const start = Math.max(0, idx - 6);
    const slice = omz.slice(start, idx + 1);
    return Math.round(slice.reduce((a, b) => a + b, 0) / slice.length);
  });

  const ctx = canvas.getContext("2d");
  if (chartHarianInstance) chartHarianInstance.destroy();

  // Create subtle gradient for area fill
  const gradient = ctx.createLinearGradient(0, 0, 0, 260);
  gradient.addColorStop(0, "rgba(190, 24, 93, 0.12)");
  gradient.addColorStop(1, "rgba(190, 24, 93, 0.0)");

  chartHarianInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Rata-Rata Bergerak 7 Hari (Tren)",
          data: ma7,
          borderColor: "#4f46e5",
          backgroundColor: "transparent",
          borderWidth: 2.2,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: "#4f46e5",
          tension: 0.35
        },
        {
          label: "Omzet Harian (Rp)",
          data: omz,
          borderColor: "#be185d",
          backgroundColor: gradient,
          borderWidth: 1.5,
          pointRadius: daily.length > 60 ? 1 : 3,
          pointHoverRadius: 5,
          fill: true,
          tension: 0.25
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatRp(ctx.raw)}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { maxTicksLimit: 14, font: { family: "'Inter', sans-serif", size: 10 }, color: "#64748b" }
        },
        y: {
          grid: { color: "rgba(226, 232, 240, 0.6)" },
          border: { display: false },
          ticks: {
            callback: (v) => "Rp" + (v / 1000).toLocaleString("id-ID") + "rb",
            font: { family: "'Inter', sans-serif", size: 10 },
            color: "#64748b"
          }
        }
      }
    }
  });
}

/**
 * Status trafik per hari: rata-rata hari >= +10% dari rata-rata ketujuh hari -> High,
 * <= -10% -> Low, selain itu Normal. Nilai 0 = tidak ada data -> "-".
 */
function trafficStatus(avgArr) {
  const withData = avgArr.filter(v => v > 0);
  const mean = withData.reduce((a, b) => a + b, 0) / (withData.length || 1);
  return avgArr.map(v => (v <= 0 ? "-" : v >= mean * 1.1 ? "High" : v <= mean * 0.9 ? "Low" : "Normal"));
}

/**
 * 4. Analisis Hari dalam Seminggu: Mean & Median Omzet
 */
function renderChartHari(hariBukaList) {
  const canvas = document.getElementById("chartHari");
  if (!canvas) return;

  const daysOrder = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const avgArr = [];
  const medArr = [];
  const counts = [];

  daysOrder.forEach(h => {
    const sub = hariBukaList.filter(d => d.hari === h).map(d => d.omz).sort((a, b) => a - b);
    const avg = sub.length ? Math.round(sub.reduce((a, b) => a + b, 0) / sub.length) : 0;
    const med = sub.length ? (sub.length % 2 === 1 ? sub[Math.floor(sub.length / 2)] : Math.round((sub[sub.length / 2 - 1] + sub[sub.length / 2]) / 2)) : 0;
    avgArr.push(avg);
    medArr.push(med);
    counts.push(sub.length);
  });

  const statuses = trafficStatus(avgArr);
  const rowsHtml = daysOrder.map((h, i) => {
    const avg = avgArr[i];
    const med = medArr[i];
    const statusLabel = statuses[i];
    const badgeColor = statusLabel === "High"
      ? "bg-danger-subtle text-danger border border-danger-subtle"
      : (statusLabel === "Low" ? "bg-warning-subtle text-warning-emphasis border border-warning-subtle" : "bg-light text-secondary border");

    return `<tr>
      <td class="fw-bold text-dark">${h} <span class="small fw-normal text-secondary">(${counts[i]} hari)</span></td>
      <td class="text-end fw-semibold tabular-nums text-dark">${formatRp(avg)}</td>
      <td class="text-end tabular-nums text-secondary">${formatRp(med)}</td>
      <td><span class="badge ${badgeColor}">${statusLabel}</span></td>
    </tr>`;
  });

  const tableEl = document.getElementById("tableRekomendasiHari");
  if (tableEl) {
    tableEl.innerHTML = rowsHtml.join("");
  }

  const ctx = canvas.getContext("2d");
  if (chartHariInstance) chartHariInstance.destroy();

  chartHariInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: daysOrder,
      datasets: [
        {
          label: "Rata-rata",
          data: avgArr,
          backgroundColor: "#be185d",
          borderRadius: 6,
          maxBarThickness: 56,
          categoryPercentage: 0.78,
          barPercentage: 0.98
        },
        {
          label: "Nilai Tengah",
          data: medArr,
          backgroundColor: "#cbd5e1",
          borderRadius: 6,
          maxBarThickness: 56,
          categoryPercentage: 0.78,
          barPercentage: 0.98
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            pointStyle: "circle",
            font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: "500" }
          }
        },
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${formatRp(ctx.raw)}` } }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 } } },
        y: {
          grid: { color: "rgba(226, 232, 240, 0.6)" },
          border: { display: false },
          ticks: { callback: (v) => "Rp" + (v / 1000).toLocaleString("id-ID") + "rb", font: { size: 10 } }
        }
      }
    }
  });
}

/**
 * 5. Siklus 10-Harian (Payday Effect)
 */
function renderChartPeriode(hariBukaList) {
  const canvas = document.getElementById("chartPeriode");
  if (!canvas) return;

  const pOrder = [
    "Periode 1 (Tgl 1-10)",
    "Periode 2 (Tgl 11-20)",
    "Periode 3 (Tgl 21-Akhir)"
  ];
  const avgArr = pOrder.map(p => {
    const sub = hariBukaList.filter(d => d.per === p);
    return sub.length ? Math.round(sub.reduce((a, b) => a + b, 0) / sub.length) : 0;
  });
  const totalArr = pOrder.map(p => {
    const sub = hariBukaList.filter(d => d.per === p);
    return sub.reduce((a, b) => a + b, 0);
  });

  const ctx = canvas.getContext("2d");
  if (chartPeriodeInstance) chartPeriodeInstance.destroy();

  chartPeriodeInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Tgl 1–10 (Awal Bulan)", "Tgl 11–20 (Tengah Bulan)", "Tgl 21–Akhir (Tanggal Tua)"],
      datasets: [
        {
          label: "Rata-Rata Omzet Harian (Rp)",
          data: avgArr,
          backgroundColor: ["#0284c7", "#4f46e5", "#d97706"],
          borderRadius: 6,
          maxBarThickness: 48
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` Rata-rata: ${formatRp(ctx.raw)} / hari (Total: ${formatRp(totalArr[ctx.dataIndex])})`
          }
        }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: "500" } } },
        y: {
          grid: { color: "rgba(226, 232, 240, 0.6)" },
          border: { display: false },
          ticks: { callback: (v) => "Rp" + (v / 1000).toLocaleString("id-ID") + "rb", font: { size: 10 } }
        }
      }
    }
  });
}

/**
 * 6. Distribusi Hari Off Kapster
 */
function renderChartKapsterOff(daily = getFilteredData().daily) {
  const canvas = document.getElementById("chartKapsterOff");
  if (!canvas) return;

  const daysOrder = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const offDays = daily.filter(d => d.off && d.off.trim() !== "");
  const countsByDay = daysOrder.map(h => offDays.filter(d => d.hari === h).length);

  const ctx = canvas.getContext("2d");
  if (chartKapsterOffInstance) chartKapsterOffInstance.destroy();

  chartKapsterOffInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: daysOrder,
      datasets: [{
        label: "Kejadian Off / Izin",
        data: countsByDay,
        backgroundColor: daysOrder.map(h => (h === "Sabtu" || h === "Minggu") ? "#e11d48" : "#0284c7"),
        borderRadius: 6,
        maxBarThickness: 34
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.raw} kali kejadian off/izin` } }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 } } },
        y: {
          grid: { color: "rgba(226, 232, 240, 0.6)" },
          border: { display: false },
          beginAtZero: true,
          ticks: { stepSize: 2, font: { size: 10 } }
        }
      }
    }
  });

  if (typeof renderKapsterTable === "function") {
    renderKapsterTable();
  }
}

function resizeAllCharts() {
  if (chartBulananInstance) chartBulananInstance.resize();
  if (chartKategoriInstance) chartKategoriInstance.resize();
  if (chartHarianInstance) chartHarianInstance.resize();
  if (chartHariInstance) chartHariInstance.resize();
  if (chartPeriodeInstance) chartPeriodeInstance.resize();
  if (chartKapsterOffInstance) chartKapsterOffInstance.resize();
}

if (typeof window !== "undefined") {
  window.renderChartBulanan = renderChartBulanan;
  window.renderChartKategori = renderChartKategori;
  window.renderChartHarian = renderChartHarian;
  window.renderChartHari = renderChartHari;
  window.renderChartPeriode = renderChartPeriode;
  window.renderChartKapsterOff = renderChartKapsterOff;
  window.resizeAllCharts = resizeAllCharts;
  window.trafficStatus = trafficStatus;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    renderChartBulanan,
    renderChartKategori,
    renderChartHarian,
    renderChartHari,
    renderChartPeriode,
    renderChartKapsterOff,
    resizeAllCharts,
    trafficStatus
  };
}
