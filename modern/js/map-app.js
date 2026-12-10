// 地図から探す（Search by Map）
// 世界のインデックス図で図郭を探す。左：検索条件、中央：地図、右：表示範囲にある図郭のリスト。
import { CONFIG } from "./config.js";
import { countSheets, describeSheet, fetchSheets, layer, loadLayerInfo } from "./data.js";
import { createFilters } from "./filters.js";
import { t } from "./i18n.js";
import { popupContent, thumbnail } from "./sheet-card.js";
import { setupShell, toast } from "./shell.js";

const [reactiveUtils] = await $arcgis.import(["@arcgis/core/core/reactiveUtils.js"]);

const $ = (id) => document.getElementById(id);
const ui = {
  map: $("map"),
  search: $("search"),
  filters: $("filters"),
  filtersPanel: $("filtersPanel"),
  resultsPanel: $("resultsPanel"),
  resultsPanelInner: $("resultsPanelInner"),
  resultList: $("resultList"),
  emptyNotice: $("emptyNotice"),
  loadMore: $("loadMore"),
};

const shell = setupShell("map", { start: ui.filtersPanel, end: ui.resultsPanel });

const state = {
  where: "ghzno_isMatchedimagefile = 1",
  loaded: 0,
  total: 0,
  token: 0, // 古い問い合わせの結果を捨てるための通し番号
};

// ---------------------------------------------------------------------------
// 地図とレイヤー
// ---------------------------------------------------------------------------
layer.title = t.appTitle;
layer.renderer = {
  type: "simple",
  symbol: {
    type: "simple-fill",
    // 図郭が何重にも重なるので塗りはなしにして、枠線で見せる（Experience Builder 版と同じ）
    color: [194, 86, 40, 0],
    outline: { color: [160, 64, 20, 0.7], width: 0.5 },
  },
};
layer.popupTemplate = {
  title: "{ghzno}",
  outFields: ["*"],
  content: ({ graphic }) => popupContent(graphic.attributes),
};

await loadLayerInfo();

// 検索条件を先に作り、その初期条件で地図を開く。
// 縮尺の初期値は Experience Builder 版と同じ区分 1〜5（1:1,000,000 以上・不明は選べば表示）
const filters = await createFilters(ui.filters, (where) => applyWhere(where), { defaultScales: CONFIG.mapDefaultScales });
ui.filters.removeAttribute("aria-busy");
state.where = filters.where();

await ui.map.viewOnReady();
// 初期表示の位置と条件を先に決めてからレイヤーを追加する（読み込みのやり直しを防ぐ）
await ui.map.goTo({ center: CONFIG.initialCenter, scale: CONFIG.initialScale }, { animate: false }).catch(() => {});
layer.definitionExpression = state.where;
ui.map.map.add(layer);
const layerView = await ui.map.whenLayerView(layer);

// 検索：図郭（ID・図幅番号・図幅名）と地名
ui.search.sources = [
  {
    layer,
    searchFields: ["ghzno", "code", "name"],
    displayField: "ghzno",
    suggestionTemplate: "{ghzno} {code} {name}",
    exactMatch: false,
    outFields: ["*"],
    name: `${t.id}・${t.mapSeriesCode}・${t.mapTitle_}`,
    placeholder: "TH000044",
    maxSuggestions: 8,
  },
];

// ---------------------------------------------------------------------------
// 右側のリスト（表示範囲にある図郭）
// ---------------------------------------------------------------------------
let highlight = null;
const clearHighlight = () => {
  highlight?.remove();
  highlight = null;
};

const openSheet = async (objectId) => {
  const query = layer.createQuery();
  query.objectIds = [objectId];
  query.returnGeometry = true;
  query.outFields = ["*"];
  const { features } = await layer.queryFeatures(query);
  const feature = features[0];
  if (!feature) return;
  shell.closePanelsOnPhone();
  await ui.map.goTo({ target: feature.geometry.extent.clone().expand(3) }).catch(() => {});
  ui.map.openPopup({ features: [feature], location: feature.geometry.extent.center });
};

const listItem = (attributes) => {
  const sheet = describeSheet(attributes);
  const item = document.createElement("calcite-list-item");
  item.label = `${sheet.code}${sheet.name !== "—" ? ` ${sheet.name}` : ""}`;
  item.description = `${sheet.id} · ${sheet.scale} · ${t.surveyYear} ${sheet.surveyYear}`;
  item.value = String(attributes.OBJECTID);

  const thumb = thumbnail(sheet, "list-thumb");
  thumb.slot = "content-start";
  item.append(thumb);

  const imageAction = document.createElement("calcite-action");
  imageAction.slot = "actions-end";
  imageAction.icon = "image";
  imageAction.text = t.showImage;
  imageAction.disabled = !sheet.hasImage;
  imageAction.addEventListener("click", (event) => {
    event.stopPropagation();
    window.open(sheet.imageUrl, "_blank", "noopener");
  });
  item.append(imageAction);

  item.addEventListener("calciteListItemSelect", () => openSheet(attributes.OBJECTID));
  item.addEventListener("mouseenter", () => {
    clearHighlight();
    highlight = layerView.highlight(attributes.OBJECTID);
  });
  item.addEventListener("mouseleave", clearHighlight);
  return item;
};

const loadPage = async (token) => {
  const rows = await fetchSheets({
    where: state.where,
    geometry: ui.map.extent,
    start: state.loaded,
    num: CONFIG.mapListPageSize,
  });
  if (token !== state.token) return;
  ui.resultList.append(...rows.map(listItem));
  state.loaded += rows.length;
  ui.loadMore.hidden = state.loaded >= state.total;
};

const refreshList = async () => {
  const token = ++state.token;
  ui.resultList.loading = true;
  try {
    const total = await countSheets({ where: state.where, geometry: ui.map.extent });
    if (token !== state.token) return;
    state.total = total;
    state.loaded = 0;
    ui.resultList.replaceChildren();
    ui.resultsPanelInner.description = t.inView(total);
    ui.emptyNotice.open = total === 0;
    await loadPage(token);
  } catch (error) {
    console.error(error);
    toast(t.loadError, "danger");
  } finally {
    if (token === state.token) ui.resultList.loading = false;
  }
};

ui.loadMore.addEventListener("click", () => loadPage(state.token).catch(console.error));

// 地図の移動が止まったら、表示範囲のリストを更新
reactiveUtils.when(
  () => ui.map.stationary && ui.map.extent,
  () => refreshList(),
);

// ---------------------------------------------------------------------------
// 検索条件
// ---------------------------------------------------------------------------
const applyWhere = (where) => {
  state.where = where;
  if (layer.definitionExpression !== where) layer.definitionExpression = where;
  refreshList();
};

refreshList();
