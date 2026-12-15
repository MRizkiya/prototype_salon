/**
 * Helper Utility Functions
 * Formatters and common functions
 */

const formatRp = (num) => {
  const n = Number(num) || 0;
  const sign = n < 0 ? "-" : "";
  return sign + "Rp" + Math.abs(Math.round(n)).toLocaleString("id-ID");
};

const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

if (typeof window !== "undefined") {
  window.formatRp = formatRp;
  window.escapeHtml = escapeHtml;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { formatRp, escapeHtml };
}
