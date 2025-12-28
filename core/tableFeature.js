/**
 * Generic Table Feature Renderer
 * Renders tables based on declarative schema
 */

import * as fmt from "./fmt.js";
import { downloadCsv } from "./csv.js";
import { createPagination, renderPaginationControls } from "./pagination.js";

/**
 * Creates a table feature from a declarative schema
 *
 * Schema structure:
 * {
 *   id: "feature-id",
 *   title: "Feature Title",
 *   theadClass: "thead-green" | "thead-blue",
 *   columns: [
 *     { key: "label", label: "Column Name", align: "left"|"right", format: "int"|"money"|"pct"|"duration"|"text" },
 *     ...
 *   ],
 *   fetchData: async (ctx) => ({ rows: [...], totals: {...} }),
 *   rowMap: (row) => ({ label: ..., value1: ..., ... }),
 *   totalMap: (totals) => ({ label: "Totals", value1: ..., ... }),
 *   csvHeaders: ["col1", "col2", ...],
 *   csvRow: (row) => [value1, value2, ...]
 * }
 */

const formatters = {
  int: fmt.fmtInt,
  money: fmt.fmtMoney,
  pct: fmt.fmtPct,
  duration: fmt.fmtDurationSec,
  text: (v) => v || "—",
};

export function createTableFeature(schema) {
  return {
    id: schema.id,

    render({ mount }) {
      const csvBtnId = `dl${schema.id}CsvBtn`;

      mount.innerHTML = `
        <div class="sectionHeader printBreak" style="margin-top: ${schema.marginTop || '30px'};">
          <div>
            <h2>${schema.title}</h2>
            ${schema.subtitle ? `<p class="muted" style="margin:6px 0 0;">${schema.subtitle}</p>` : ""}
          </div>
          <div class="sectionActions">
            <button id="${csvBtnId}" class="ghost" disabled>CSV</button>
          </div>
        </div>
        <table>
          <thead class="${schema.theadClass || 'thead-green'}">
            <tr>
              ${schema.columns.map((col) => `<th class="${col.align === 'right' ? 'right' : ''}">${col.label}</th>`).join("")}
            </tr>
          </thead>
          <tbody id="${schema.id}Body">
            <tr><td colspan="${schema.columns.length}" class="muted">Conecte e selecione uma property.</td></tr>
          </tbody>
        </table>
        <div id="${schema.id}Pagination"></div>
        ${schema.extraHtml || ""}
      `;
    },

    setDownloadsEnabled(on, { root }) {
      const btn = root.querySelector(`#dl${schema.id}CsvBtn`);
      if (btn) btn.disabled = !on;
    },

    async load({ propertyId, root, api, ui, state }) {
      if (!state) state = {};
      state.propertyId = propertyId;

      ui.setStatus(`Carregando ${schema.title}…`);

      const data = await schema.fetchData({ propertyId, api });
      state.lastData = data;

      // Create pagination (10 items per page)
      const pagination = createPagination(data.rows, 10);
      state.pagination = pagination;

      // Render function for current page
      const renderCurrentPage = () => {
        const body = root.querySelector(`#${schema.id}Body`);
        body.innerHTML = "";

        // Render rows for current page
        const pageRows = pagination.getPageItems();
        for (const rawRow of pageRows) {
          const mappedRow = schema.rowMap(rawRow);
          const tr = document.createElement("tr");

          for (const col of schema.columns) {
            const td = document.createElement("td");
            if (col.align === "right") td.className = "right";
            if (col.cellClass) td.className += " " + col.cellClass(mappedRow);

            const formatter = formatters[col.format] || formatters.text;
            td.textContent = formatter(mappedRow[col.key]);
            tr.appendChild(td);
          }

          body.appendChild(tr);
        }

        // Render totals row (always visible on every page)
        if (schema.totalMap && data.totals) {
          const mappedTotal = schema.totalMap(data.totals);
          const trTotal = document.createElement("tr");
          trTotal.className = "totalRow";

          for (const col of schema.columns) {
            const td = document.createElement("td");
            if (col.align === "right") td.className = "right";

            const formatter = formatters[col.format] || formatters.text;
            td.textContent = formatter(mappedTotal[col.key]);
            trTotal.appendChild(td);
          }

          body.appendChild(trTotal);
        }

        // Render pagination controls
        renderPaginationControls(`${schema.id}Pagination`, pagination, renderCurrentPage);
      };

      // Initial render
      renderCurrentPage();

      // Setup CSV download
      const csvBtn = root.querySelector(`#dl${schema.id}CsvBtn`);
      csvBtn.onclick = () => {
        if (!state.lastData) return;
        const rows = state.lastData.rows.map(schema.csvRow);
        const filename = `${schema.id}_${fmt.safeFilePart(state.propertyId)}_${fmt.todayStamp()}.csv`;
        downloadCsv(filename, schema.csvHeaders, rows);
      };

      // Call extra setup if provided
      if (schema.extraSetup) {
        schema.extraSetup({ root, data, state, api });
      }

      ui.setStatus("OK.");
    },
  };
}
