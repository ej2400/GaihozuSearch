// リストから探す（Search by List）
// 左：検索条件、右：該当する図郭のカード一覧（サムネイル付き）。CSV で保存できる。
import { CONFIG } from "./config.js";
import { countSheets, describeSheet, fetchAllSheets, fetchSheets, loadLayerInfo, sheetRows } from "./data.js";
import { downloadCsv } from "./csv.js";
import { createFilters } from "./filters.js";
import { LANG, t } from "./i18n.js";
import { listCard } from "./sheet-card.js";
import { setupShell, toast } from "./shell.js";

const $ = (id) => document.getElementById(id);
const ui = {
  filters: $("filters"),
  filtersPanel: $("filtersPanel"),
  keyword: $("keyword"),
  sort: $("sort"),
  count: $("count"),
  exportCsv: $("exportCsv"),
  cards: $("cards"),
  status: $("status"),
  loadMore: $("loadMore"),
};

setupShell("list", { start: ui.filtersPanel });

const state = { filterWhere: "ghzno_isMatchedimagefile = 1", loaded: 0, total: 0, token: 0 };

// ---------------------------------------------------------------------------
// 条件
// ---------------------------------------------------------------------------
const sqlText = (value) => value.replaceAll("'", "''");

/** 検索条件パネル＋キーワード（ID・図幅番号・図幅名の部分一致） */
const currentWhere = () => {
  const keyword = ui.keyword.value.trim().toUpperCase();
  if (!keyword) return state.filterWhere;
  const like = `'%${sqlText(keyword)}%'`;
  return `(${state.filterWhere}) AND (UPPER(ghzno) LIKE ${like} OR UPPER(code) LIKE ${like} OR UPPER(name) LIKE ${like})`;
};

/** 年で並べるときは新しい順（年が不明のものは最後）、ID は昇順 */
const currentOrder = () => {
  const field = ui.sort.value || "ghzno";
  return field === "ghzno" ? ["ghzno"] : [`${field} DESC`, "ghzno"];
};

// ---------------------------------------------------------------------------
// 一覧
// ---------------------------------------------------------------------------
const showStatus = (text) => {
  ui.status.textContent = text ?? "";
  ui.status.hidden = !text;
};

const loadPage = async (token) => {
  const rows = await fetchSheets({ where: currentWhere(), orderBy: currentOrder(), start: state.loaded, num: CONFIG.listPageSize });
  if (token !== state.token) return;
  ui.cards.append(...rows.map(listCard));
  state.loaded += rows.length;
  ui.loadMore.hidden = state.loaded >= state.total;
};

const refresh = async () => {
  const token = ++state.token;
  ui.cards.setAttribute("aria-busy", "true");
  try {
    const total = await countSheets({ where: currentWhere() });
    if (token !== state.token) return;
    state.total = total;
    state.loaded = 0;
    ui.cards.replaceChildren();
    ui.count.textContent = t.count(total);
    ui.exportCsv.disabled = total === 0;
    showStatus(total === 0 ? t.noResults : null);
    await loadPage(token);
  } catch (error) {
    console.error(error);
    showStatus(t.loadError);
  } finally {
    if (token === state.token) ui.cards.removeAttribute("aria-busy");
  }
};

ui.loadMore.addEventListener("click", async () => {
  ui.loadMore.loading = true;
  try {
    await loadPage(state.token);
  } catch (error) {
    console.error(error);
    toast(t.loadError, "danger");
  } finally {
    ui.loadMore.loading = false;
  }
});

let keywordTimer;
ui.keyword.addEventListener("calciteInputTextInput", () => {
  clearTimeout(keywordTimer);
  keywordTimer = setTimeout(refresh, 400);
});
ui.sort.addEventListener("calciteSelectChange", refresh);

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------
ui.exportCsv.addEventListener("click", async () => {
  ui.exportCsv.loading = true;
  const label = ui.exportCsv.textContent;
  ui.exportCsv.textContent = t.exporting;
  try {
    const records = await fetchAllSheets({ where: currentWhere(), orderBy: currentOrder() });
    const header = [...sheetRows(describeSheet(records[0] ?? {})).map(([name]) => name), "URL"];
    const rows = records.map((a) => {
      const sheet = describeSheet(a);
      return [...sheetRows(sheet).map(([, value]) => value), sheet.imageUrl];
    });
    const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    downloadCsv([header, ...rows], `gaihozu_${LANG}_${stamp}.csv`);
    toast(t.exported(records.length));
  } catch (error) {
    console.error(error);
    toast(t.loadError, "danger");
  } finally {
    ui.exportCsv.loading = false;
    ui.exportCsv.textContent = label;
  }
});

// ---------------------------------------------------------------------------
// 起動
// ---------------------------------------------------------------------------
await loadLayerInfo();
const filters = await createFilters(ui.filters, (where) => {
  state.filterWhere = where;
  refresh();
});
ui.filters.removeAttribute("aria-busy");
state.filterWhere = filters.where();
refresh();
