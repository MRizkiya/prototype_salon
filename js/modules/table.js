/**
 * Table Module - Editorial Data Tables (Bootstrap 5.3 Styled)
 * Formats, searches, and renders transactions with clean financial typography
 */

function renderKapsterTable() {
  const filterEl = document.getElementById("filterKapster");
  const tableEl = document.getElementById("tableKapsterOffList");
  if (!tableEl) return;

  const filterVal = filterEl ? filterEl.value : "ALL";
  const { daily } = getFilteredData();
  const offDays = daily.filter(d => d.off && d.off.trim() !== "").filter(d => {
    if (filterVal === "ALL") return true;
    return d.off.toLowerCase().includes(filterVal.toLowerCase());
  });

  tableEl.innerHTML = offDays.map(d => {
    return `<tr>
      <td class="font-mono text-secondary">${d.tgl}</td>
      <td class="text-secondary">${monthLabel(d.bln)}</td>
      <td class="fw-semibold text-dark">${d.hari}</td>
      <td class="fw-semibold text-danger">${escapeHtml(d.off)}</td>
      <td class="text-end fw-semibold tabular-nums text-dark">${formatRp(d.omz)}</td>
    </tr>`;
  }).join("");
}

function renderDetailTable() {
  const tableBody = document.getElementById("tableDetailBody");
  const countInfo = document.getElementById("tableCountInfo");
  if (!tableBody) return;

  const { detail } = typeof getFilteredData === "function" ? getFilteredData() : { detail: DETAIL_DATA };
  const searchInput = document.getElementById("searchTable");
  const groupFilter = document.getElementById("filterKelompok");

  const q = searchInput ? searchInput.value.trim().toLowerCase() : "";
  const kelFilter = groupFilter ? groupFilter.value : "ALL";

  const filtered = detail.filter(r => {
    if (kelFilter !== "ALL" && r.kel !== kelFilter) return false;
    if (q && !(
      r.ket.toLowerCase().includes(q) ||
      r.kat.toLowerCase().includes(q) ||
      r.tgl.includes(q) ||
      (r.off && r.off.toLowerCase().includes(q))
    )) {
      return false;
    }
    return true;
  });

  if (countInfo) {
    countInfo.innerHTML = `Menampilkan <span class="fw-semibold text-dark">${filtered.length}</span> dari <span class="fw-semibold text-dark">${detail.length}</span> baris transaksi pada periode aktif.`;
  }

  tableBody.innerHTML = filtered.map(r => {
    return `<tr>
      <td class="font-mono text-secondary text-nowrap">${r.tgl}</td>
      <td class="text-secondary">${r.hari}</td>
      <td class="fw-semibold text-dark">${escapeHtml(r.ket)}</td>
      <td class="text-end fw-semibold tabular-nums text-success">${r.d > 0 ? formatRp(r.d) : "-"}</td>
      <td class="text-end fw-semibold tabular-nums text-danger">${r.k > 0 ? formatRp(r.k) : "-"}</td>
      <td class="text-danger fw-medium">${escapeHtml(r.off || "-")}</td>
    </tr>`;
  }).join("");
}

if (typeof window !== "undefined") {
  window.renderKapsterTable = renderKapsterTable;
  window.renderDetailTable = renderDetailTable;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { renderKapsterTable, renderDetailTable };
}
