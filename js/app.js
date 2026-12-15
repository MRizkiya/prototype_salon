/**
 * Main Application Script - Dashboard Salon Sri Ratu
 * Coordinates tab switching, state updates, event listeners, and initialization
 */

function refreshDashboard() {
  const { daily, detail } = getFilteredData();
  const hariBukaList = daily.filter(d => d.st !== "Libur / Tutup");

  // 1. Update KPI Summary Cards
  updateKPIs({ daily });

  // 2. Re-render Charts with Filtered Data
  renderChartBulanan(daily);
  renderChartHari(hariBukaList);
  renderChartKapsterOff(daily);

  // 3. Re-render Detail Transaction Table
  renderDetailTable();

  // 4. Forecast (selalu dari seluruh data, tidak ikut filter bulan)
  if (typeof renderForecastPanel === "function") renderForecastPanel();
}

// Catatan momen khusus pada label filter bulan
const MONTH_NOTES = { "2026-03": " (Lebaran)", "2026-05": " (Idul Adha)" };

/**
 * Isi ulang opsi filter bulan dari data (YYYY-MM), pertahankan pilihan jika masih ada.
 */
function buildMonthFilter() {
  const select = document.getElementById("filterBulan");
  if (!select) return;
  const current = select.value;
  const months = [...new Set(DAILY_DATA.map(d => d.bln))].sort();
  select.innerHTML = `<option value="ALL">Semua Bulan</option>` +
    months.map(m => `<option value="${m}">${monthLabel(m)}${MONTH_NOTES[m] || ""}</option>`).join("");
  select.value = months.includes(current) ? current : "ALL";
}

/**
 * Initialize Tab Navigation
 */
function initTabNavigation() {
  const tabButtons = document.querySelectorAll(".nav-tab");
  const tabPanels = document.querySelectorAll(".tab-panel");

  tabButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tab");

      // Update button visual states
      tabButtons.forEach(b => {
        b.classList.remove("tab-active");
        b.classList.add("tab-inactive");
      });
      btn.classList.remove("tab-inactive");
      btn.classList.add("tab-active");

      // Show/hide corresponding tab panel
      tabPanels.forEach(panel => {
        if (panel.id === target) {
          panel.classList.remove("hidden");
        } else {
          panel.classList.add("hidden");
        }
      });

      // Close mobile offcanvas if open
      const offcanvasEl = document.getElementById("sidebarMenu");
      if (offcanvasEl && typeof bootstrap !== "undefined" && bootstrap.Offcanvas) {
        const bsOffcanvas = bootstrap.Offcanvas.getInstance(offcanvasEl);
        if (bsOffcanvas) bsOffcanvas.hide();
      }

      // Scroll smoothly to top when switching tab
      window.scrollTo({ top: 0, behavior: "smooth" });

      // Trigger resize for Chart.js to ensure responsive canvas fits correctly
      window.dispatchEvent(new Event("resize"));
      if (typeof resizeAllCharts === "function") {
        resizeAllCharts();
      }
    });
  });
}

/**
 * Register Global Event Listeners
 */
function initEventListeners() {
  // Global Period Filter
  const filterBulan = document.getElementById("filterBulan");
  if (filterBulan) {
    filterBulan.addEventListener("change", refreshDashboard);
  }

  // Staff Off Filter
  const filterKapster = document.getElementById("filterKapster");
  if (filterKapster) {
    filterKapster.addEventListener("change", renderKapsterTable);
  }

  // Financial View Switcher (Bulanan vs Harian)
  const selectTipeKeuangan = document.getElementById("selectTipeKeuangan");
  if (selectTipeKeuangan) {
    selectTipeKeuangan.addEventListener("change", (e) => {
      const isHarian = e.target.value === "harian";
      const titleEl = document.getElementById("chartKeuanganTitle");
      const cBulanan = document.getElementById("containerChartBulanan");
      const cHari = document.getElementById("containerChartHari");

      if (titleEl) titleEl.textContent = isHarian ? "Keuangan Harian" : "Keuangan Bulanan";
      if (cBulanan) cBulanan.classList.toggle("d-none", isHarian);
      if (cHari) cHari.classList.toggle("d-none", !isHarian);

      const { daily } = getFilteredData();
      if (isHarian) {
        renderChartHari(daily.filter(d => d.st !== "Libur / Tutup"));
      } else {
        renderChartBulanan(daily);
      }
    });
  }

  // Table Page: Explorer Table
  const searchTable = document.getElementById("searchTable");
  if (searchTable) {
    searchTable.addEventListener("input", renderDetailTable);
  }

  const filterKelompok = document.getElementById("filterKelompok");
  if (filterKelompok) {
    filterKelompok.addEventListener("change", renderDetailTable);
  }
}

/**
 * Bootstrap Application when DOM is ready
 */
window.addEventListener("DOMContentLoaded", async () => {
  initTabNavigation();
  initEventListeners();

  const { source } = await loadData();
  const banner = document.getElementById("bannerReadOnly");
  if (banner) banner.classList.toggle("d-none", source !== "static");
  if (typeof initInputForm === "function") initInputForm(source === "api");

  buildMonthFilter();
  refreshDashboard();
});
