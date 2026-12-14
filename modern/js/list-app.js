// リストから探す（Search by List）
// 左：検索条件、右：該当する図郭のカード一覧（サムネイル付き）。CSV で保存できる。
import { BASEMAP_STORAGE_KEY, BASEMAPS, CONFIG, SCALE_COLORS } from "./config.js";
import { countSheets, describeSheet, fetchAllSheets, fetchSheets, layer, loadLayerInfo, sheetRows } from "./data.js";
import { downloadCsv } from "./csv.js";
import { createFilters, renderActiveFilters } from "./filters.js";
import { LANG, t } from "./i18n.js";
import { listCard, sheetDetail } from "./sheet-card.js";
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
  activeFilters: $("activeFilters"),
  detailDialog: $("detailDialog"),
  detailContent: $("detailContent"),
  locator: $("locator"),
};

const [Graphic, Basemap] = await $arcgis.import(["@arcgis/core/Graphic.js", "@arcgis/core/Basemap.js"]);

// 詳細ダイアログの位置図は、地図ページで選んだ背景地図に合わせる（なければ既定）
{
  let saved = null;
  try {
    saved = localStorage.getItem(BASEMAP_STORAGE_KEY);
  } catch {
    /* 既定のまま */
  }
  const option = BASEMAPS.find((b) => b.key === saved) ?? BASEMAPS[0];
  $("locator").basemap = option.item ? new Basemap({ portalItem: { id: option.item } }) : option.id;
}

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
  ui.cards.append(...rows.map((attributes) => listCard(attributes, openDetail)));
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

// 続きを読み込む（ボタンを押したとき、またはボタンが画面に近づいたとき）
let loadingMore = false;
const loadMore = async () => {
  if (loadingMore || ui.loadMore.hidden || state.loaded >= state.total) return;
  loadingMore = true;
  ui.loadMore.loading = true;
  try {
    await loadPage(state.token);
  } catch (error) {
    console.error(error);
    toast(t.loadError, "danger");
  } finally {
    ui.loadMore.loading = false;
    loadingMore = false;
  }
  // 画面が大きく、読み込んだ後もボタンが近くに見えている場合は続けて読み込む
  requestAnimationFrame(() => {
    if (nearBottom()) loadMore();
  });
};
ui.loadMore.addEventListener("click", loadMore);

// 無限スクロール：「さらに読み込む」ボタンが表示範囲の下 600px 以内に来たら自動で読み込む
// （一覧はページではなく <main> の中でスクロールするので、そこを基準にする）
const scroller = ui.loadMore.closest(".list-main");
const PREFETCH_PX = 600;
const nearBottom = () =>
  !ui.loadMore.hidden && ui.loadMore.getBoundingClientRect().top < scroller.getBoundingClientRect().bottom + PREFETCH_PX;
new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && loadMore(), {
  root: scroller,
  rootMargin: `0px 0px ${PREFETCH_PX}px 0px`,
}).observe(ui.loadMore);

let keywordTimer;
ui.keyword.addEventListener("calciteInputTextInput", () => {
  clearTimeout(keywordTimer);
  keywordTimer = setTimeout(refresh, 400);
});
ui.sort.addEventListener("calciteSelectChange", refresh);

// ---------------------------------------------------------------------------
// 詳細ダイアログ（大きなサムネイル・メタデータ・位置図）
// ---------------------------------------------------------------------------
const openDetail = async (attributes) => {
  const sheet = describeSheet(attributes);
  ui.detailDialog.heading = `${sheet.code}${sheet.name !== "—" ? ` ${sheet.name}` : ""}`;
  ui.detailDialog.description = sheet.id;
  ui.detailContent.replaceChildren(sheetDetail(attributes));
  ui.detailDialog.open = true;

  // 位置図：図郭の範囲を表示
  try {
    const query = layer.createQuery();
    query.objectIds = [attributes.OBJECTID];
    query.returnGeometry = true;
    const { features } = await layer.queryFeatures(query);
    const geometry = features[0]?.geometry;
    await ui.locator.viewOnReady();
    ui.locator.graphics.removeAll();
    if (!geometry) return;
    const color = SCALE_COLORS[attributes.scale_group] ?? SCALE_COLORS[9];
    ui.locator.graphics.add(
      new Graphic({
        geometry,
        symbol: { type: "simple-fill", color: [...hexToRgb(color), 0.2], outline: { color, width: 2 } },
      }),
    );
    await ui.locator.goTo(geometry.extent.clone().expand(6), { animate: false }).catch(() => {});
  } catch (error) {
    console.error(error);
  }
};

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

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
  renderActiveFilters(ui.activeFilters, filters);
  refresh();
});
ui.filters.removeAttribute("aria-busy");
state.filterWhere = filters.where();
renderActiveFilters(ui.activeFilters, filters);
refresh();
