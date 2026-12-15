/**
 * KPI & Filter Module
 * Calculates financial metrics and updates dashboard KPI cards
 */

function getFilteredData() {
  const selectedMonth = document.getElementById("filterBulan").value;
  const daily = selectedMonth === "ALL" ? DAILY_DATA : DAILY_DATA.filter(d => d.bln === selectedMonth);
  const detail = selectedMonth === "ALL" ? DETAIL_DATA : DETAIL_DATA.filter(d => d.bln === selectedMonth);
  return { daily, detail, selectedMonth };
}

function updateKPIs(providedData) {
  const { daily } = providedData || getFilteredData();

  const hariBukaList = daily.filter(d => d.st !== "Libur / Tutup");
  const totalOmzet = daily.reduce((acc, d) => acc + d.omz, 0);
  const totalOpex = daily.reduce((acc, d) => acc + d.opex, 0);
  const totalLaba = totalOmzet - totalOpex;
  const totalQris = daily.reduce((acc, d) => acc + d.qris, 0);
  const totalTf = daily.reduce((acc, d) => acc + d.tf, 0);
  const totalSetoran = totalQris + totalTf;

  const avgOmzet = hariBukaList.length > 0 ? totalOmzet / hariBukaList.length : 0;
  const marginPct = totalOmzet > 0 ? ((totalLaba / totalOmzet) * 100).toFixed(1) : "0.0";
  const opexPct = totalOmzet > 0 ? ((totalOpex / totalOmzet) * 100).toFixed(1) : "0.0";

  const kpiHariBuka = document.getElementById("kpiHariBuka");
  const kpiOmzet = document.getElementById("kpiOmzet");
  const kpiAvgOmzet = document.getElementById("kpiAvgOmzet");
  const kpiOpex = document.getElementById("kpiOpex");
  const kpiOpexRatio = document.getElementById("kpiOpexRatio");
  const kpiLaba = document.getElementById("kpiLaba");
  const kpiMarginBadge = document.getElementById("kpiMarginBadge");
  const kpiSetoran = document.getElementById("kpiSetoran");
  const kpiSetoranDetail = document.getElementById("kpiSetoranDetail");

  if (kpiHariBuka) kpiHariBuka.textContent = `${hariBukaList.length} Hari Buka`;
  if (kpiOmzet) kpiOmzet.textContent = formatRp(totalOmzet);
  if (kpiAvgOmzet) kpiAvgOmzet.textContent = `Rata-rata: ${formatRp(avgOmzet)} / hari buka`;
  if (kpiOpex) kpiOpex.textContent = formatRp(totalOpex);
  if (kpiOpexRatio) kpiOpexRatio.textContent = `Rasio Biaya terhadap Omzet: ${opexPct}%`;
  if (kpiLaba) kpiLaba.textContent = formatRp(totalLaba);
  if (kpiMarginBadge) kpiMarginBadge.textContent = `Margin ${marginPct}%`;
  if (kpiSetoran) kpiSetoran.textContent = formatRp(totalSetoran);
  if (kpiSetoranDetail) kpiSetoranDetail.textContent = `QRIS: ${formatRp(totalQris)} • Tf: ${formatRp(totalTf)}`;

  return { daily, hariBukaList, totalOmzet, totalOpex, totalLaba, totalSetoran };
}

if (typeof window !== "undefined") {
  window.getFilteredData = getFilteredData;
  window.updateKPIs = updateKPIs;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { getFilteredData, updateKPIs };
}
