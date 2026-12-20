// 地図から探す（Search by Map）
// 世界のインデックス図で図郭を探す。左：検索条件、中央：地図、右：結果。
//
// 右パネルは 3 段階（calcite-flow で重ね、「戻る」で戻る）
//   1. 表示範囲にある図郭の一覧（地図を動かすと更新）
//   2. 地図をクリックした地点を含む図郭の一覧（縮尺の大きい順）
//   3. 図郭の詳細（サムネイル・画像へのリンク・メタデータ）
import { BASEMAP_STORAGE_KEY, BASEMAPS, CONFIG, OUTLINE_WIDTH, SCALE_COLORS } from "./config.js";
import { countSheets, describeSheet, fetchSheets, layer, loadLayerInfo } from "./data.js";
import { createFilters, renderActiveFilters } from "./filters.js";
import { t } from "./i18n.js";
import { sheetDetail, thumbnail } from "./sheet-card.js";
import { isPhone, setupShell, toast } from "./shell.js";

const [reactiveUtils, Basemap] = await $arcgis.import(["@arcgis/core/core/reactiveUtils.js", "@arcgis/core/Basemap.js"]);

const $ = (id) => document.getElementById(id);
const ui = {
  map: $("map"),
  search: $("search"),
  basemapGallery: $("basemapGallery"),
  hoverTip: $("hoverTip"),
  filters: $("filters"),
  filtersPanel: $("filtersPanel"),
  resultsPanel: $("resultsPanel"),
  resultsFlow: $("resultsFlow"),
  viewItem: $("viewItem"),
  hintNotice: $("hintNotice"),
  activeFilters: $("activeFilters"),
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
// 使い方のヒント（一度閉じたら次からは出さない）
// ---------------------------------------------------------------------------
const HINT_KEY = "gaihozuSearch.hintClosed";
let hintClosed = false;
try {
  hintClosed = Boolean(localStorage.getItem(HINT_KEY));
} catch {
  /* 保存できない環境では毎回表示 */
}
ui.hintNotice.open = !hintClosed;
ui.hintNotice.addEventListener("calciteNoticeClose", () => {
  try {
    localStorage.setItem(HINT_KEY, "1");
  } catch {
    /* 無視 */
  }
});

// ---------------------------------------------------------------------------
// 地図とレイヤー（枠線の色＝縮尺。検索条件の縮尺ボタンが凡例を兼ねる）
// ---------------------------------------------------------------------------
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/**
 * 図郭の枠線（塗りはなし：図郭が何重にも重なるため）。
 * 暗い背景地図（衛星画像など）では、濃い色の枠線が沈まないよう白い縁取りを付ける。
 * 縮尺が不明の図郭は破線。
 */
const outline = (hex, halo, dashed = false) => ({
  type: "cim",
  data: {
    type: "CIMSymbolReference",
    symbol: {
      type: "CIMPolygonSymbol",
      symbolLayers: [
        // 細い線：図郭が密集する地域でも色の塊に見えにくくする
        {
          type: "CIMSolidStroke",
          enable: true,
          width: OUTLINE_WIDTH,
          color: [...hexToRgb(hex), 255],
          effects: dashed ? [{ type: "CIMGeometricEffectDashes", dashTemplate: [4, 3], lineDashEnding: "NoConstraint" }] : [],
        },
        { type: "CIMSolidStroke", enable: halo, width: 2.4, color: [255, 255, 255, 190] },
        // 見えない塗り：これがないと枠線の上しか反応せず、図郭の内側にカーソルを乗せても選べない
        { type: "CIMSolidFill", enable: true, color: [255, 255, 255, 1] },
      ],
    },
  },
});
const makeRenderer = (halo = false) => ({
  type: "unique-value",
  field: "scale_group",
  defaultSymbol: outline(SCALE_COLORS[9], halo, true),
  uniqueValueInfos: Object.entries(SCALE_COLORS).map(([code, hex]) => ({
    value: Number(code),
    symbol: outline(hex, halo, code === "9"), // 不明は破線
  })),
});
layer.title = t.appTitle;
layer.renderer = makeRenderer();

// ---------------------------------------------------------------------------
// 背景地図の切り替え（選んだものは次回も使う）
// ---------------------------------------------------------------------------
const BASEMAP_KEY = BASEMAP_STORAGE_KEY;
const basemapOptions = BASEMAPS.map((option) => {
  const title = t.basemaps[option.key];
  const basemap = option.item
    ? new Basemap({ portalItem: { id: option.item }, title, id: option.key })
    : Basemap.fromId(option.id).clone();
  basemap.title = title;
  basemap.id = option.key;
  return { option, basemap };
});
// 背景地図の一覧は配列で渡す（ギャラリー側で一覧の形に変換される）
ui.basemapGallery.source = basemapOptions.map((b) => b.basemap);
// 背景地図を読み込むと名前が既定の名前で上書きされるので、こちらの名前に戻す
for (const { option, basemap } of basemapOptions) {
  basemap.load().then(() => (basemap.title = t.basemaps[option.key])).catch(() => {});
}
const applyBasemapStyle = (basemap) => {
  const option = basemapOptions.find((b) => b.basemap === basemap || b.option.key === basemap?.id)?.option;
  layer.renderer = makeRenderer(Boolean(option?.dark));
};
let savedBasemap = null;
try {
  savedBasemap = localStorage.getItem(BASEMAP_KEY);
} catch {
  /* 保存できない環境では既定のまま */
}
const initialBasemap = basemapOptions.find((b) => b.option.key === savedBasemap) ?? basemapOptions[0];
ui.map.basemap = initialBasemap.basemap;
applyBasemapStyle(initialBasemap.basemap);
reactiveUtils.watch(
  () => ui.map.map?.basemap,
  (basemap) => {
    if (!basemap) return;
    applyBasemapStyle(basemap);
    try {
      localStorage.setItem(BASEMAP_KEY, basemap?.id ?? "");
    } catch {
      /* 無視 */
    }
  },
);


await loadLayerInfo();

// 検索条件を先に作り、その初期条件で地図を開く。
// 縮尺の初期値は Experience Builder 版と同じ区分 1〜5（1:1,000,000 以上・不明は選べば表示）
const filters = await createFilters(ui.filters, (where) => applyWhere(where), {
  defaultScales: CONFIG.mapDefaultScales,
  // 縮尺ごとの件数・年のグラフを「表示範囲 / 全体」で出す（地図の準備前は全体のみ）
  viewGeometry: () => (ui.map.ready ? ui.map.extent : null),
});
ui.filters.removeAttribute("aria-busy");
state.where = filters.where();
renderActiveFilters(ui.activeFilters, filters);

await ui.map.viewOnReady();
// 初期表示の位置と条件を先に決めてからレイヤーを追加する（読み込みのやり直しを防ぐ）
await ui.map.goTo({ center: CONFIG.initialCenter, scale: CONFIG.initialScale }, { animate: false }).catch(() => {});
layer.definitionExpression = state.where;
ui.map.map.add(layer);
const layerView = await ui.map.whenLayerView(layer);

// 検索：図郭（ID・図幅番号・図幅名）と地名。図郭を選んだら詳細を開く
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
ui.search.popupDisabled = true;
ui.search.addEventListener("arcgisSelectResult", (event) => {
  const attributes = event.detail?.result?.feature?.attributes;
  if (attributes?.ghzno) showDetail(attributes);
});

// ---------------------------------------------------------------------------
// 強調表示
// ---------------------------------------------------------------------------
const highlights = { hover: null, selected: null };
const setHighlight = (key, objectIds) => {
  highlights[key]?.remove();
  highlights[key] = objectIds?.length ? layerView.highlight(objectIds) : null;
};

const zoomToSheet = async (objectId) => {
  const query = layer.createQuery();
  query.objectIds = [objectId];
  query.returnGeometry = true;
  const { features } = await layer.queryFeatures(query);
  const geometry = features[0]?.geometry;
  if (!geometry) return;
  shell.closePanelsOnPhone();
  await ui.map.goTo(geometry.extent.clone().expand(3)).catch(() => {});
};

// ---------------------------------------------------------------------------
// 右パネル
// ---------------------------------------------------------------------------
const openResultsPanel = () => {
  if (ui.resultsPanel.collapsed) $("resultsToggle").click();
};

/** 一覧の 1 行 */
const listItem = (attributes) => {
  const sheet = describeSheet(attributes);
  const item = document.createElement("calcite-list-item");
  item.label = `${sheet.code}${sheet.name !== "—" ? ` ${sheet.name}` : ""}`;
  item.description = `${sheet.id} · ${sheet.scale} · ${t.surveyYear} ${sheet.surveyYear}`;
  item.value = String(attributes.OBJECTID);

  // サムネイルの左端の色＝縮尺（地図の枠線と同じ色）
  const thumb = thumbnail(sheet, "list-thumb");
  thumb.slot = "content-start";
  thumb.style.borderLeftColor = SCALE_COLORS[attributes.scale_group] ?? SCALE_COLORS[9];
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

  item.addEventListener("calciteListItemSelect", () => showDetail(attributes));
  item.addEventListener("mouseenter", () => setHighlight("hover", [attributes.OBJECTID]));
  item.addEventListener("mouseleave", () => setHighlight("hover", null));
  return item;
};

/** 表示範囲の一覧より後ろに重ねた項目（地点の一覧・詳細）を閉じる */
const popToViewList = () => {
  for (const item of [...ui.resultsFlow.querySelectorAll("calcite-flow-item")].slice(1)) item.remove();
  ui.viewItem.selected = true;
  setHighlight("selected", null);
};

const pushFlowItem = (heading, description, content) => {
  const item = document.createElement("calcite-flow-item");
  item.heading = heading;
  item.description = description ?? "";
  item.append(content);
  item.addEventListener("calciteFlowItemBack", () => {
    // 戻ったら、この項目を外して 1 つ前を表示し、そこで強調していた図郭に戻す
    queueMicrotask(() => {
      item.remove();
      const current = [...ui.resultsFlow.querySelectorAll("calcite-flow-item")].at(-1);
      if (current) current.selected = true;
      setHighlight("selected", current?._highlightIds ?? null);
    });
  });
  // Calcite 5 の flow は selected の項目を表示する
  for (const other of ui.resultsFlow.querySelectorAll("calcite-flow-item")) other.selected = false;
  item.selected = true;
  ui.resultsFlow.append(item);
  openResultsPanel();
  return item;
};

/** 図郭の詳細 */
const showDetail = (attributes) => {
  const current = [...ui.resultsFlow.querySelectorAll("calcite-flow-item")].at(-1);
  if (current?._detailOf) current.remove(); // 詳細から詳細へは置き換える
  // 地点の一覧から開いたときは、戻る先が地点の一覧になる
  const detail = sheetDetail(attributes, { onZoom: () => zoomToSheet(attributes.OBJECTID) });
  const item = pushFlowItem(attributes.ghzno, describeSheet(attributes).scale, detail);
  item._detailOf = attributes.OBJECTID;
  item._highlightIds = [attributes.OBJECTID];
  setHighlight("selected", item._highlightIds);
};

/** 画面上の位置にある図郭（マウスを乗せたときの表示と同じ判定。縮尺の大きい順） */
const sheetsAtScreenPoint = async (screenPoint) => {
  const { results } = await ui.map.hitTest(screenPoint, { include: [layer] });
  return results
    .map((r) => r.graphic)
    .filter((g) => g?.attributes?.ghzno)
    .sort((a, b) => (a.attributes.scale_group ?? 9) - (b.attributes.scale_group ?? 9) || a.attributes.ghzno.localeCompare(b.attributes.ghzno));
};

/** 地図をクリックした地点にある図郭の一覧 */
const showSheetsAtPoint = async (screenPoint) => {
  const features = await sheetsAtScreenPoint(screenPoint);
  popToViewList();
  if (features.length === 0) return;
  if (features.length === 1) {
    showDetail(features[0].attributes);
    return;
  }
  const list = document.createElement("calcite-list");
  list.label = t.sheetsAtPoint(features.length);
  list.selectionMode = "none";
  list.append(...features.map((f) => listItem(f.attributes)));
  const item = pushFlowItem(t.sheetsAtPoint(features.length), t.backToView, list);
  item._highlightIds = features.map((f) => f.attributes.OBJECTID);
  setHighlight("selected", item._highlightIds);
};

ui.map.addEventListener("arcgisViewClick", (event) => {
  setHoverTip(null);
  showSheetsAtPoint(event.detail).catch((error) => {
    console.error(error);
    toast(t.loadError, "danger");
  });
});

// ---------------------------------------------------------------------------
// マウスを乗せた図郭の名前を表示（タッチ操作では出さない）
// ---------------------------------------------------------------------------
const setHoverTip = (info) => {
  if (!info) {
    ui.hoverTip.hidden = true;
    setHighlight("hover", null);
    ui.map.style.cursor = "";
    return;
  }
  const { attributes, more, x, y } = info;
  const sheet = describeSheet(attributes);
  const title = document.createElement("strong");
  title.textContent = `${sheet.code}${sheet.name !== "—" ? ` ${sheet.name}` : ""}`;
  const sub = document.createElement("span");
  sub.textContent = `${sheet.id} · ${sheet.scale}${more ? ` · ${t.hoverMore(more)}` : ""}`;
  ui.hoverTip.replaceChildren(title, sub);
  // 地図の右端・下端ではカーソルの左側・上側に出して、地図の外にはみ出さないようにする
  ui.hoverTip.hidden = false;
  const area = ui.hoverTip.parentElement;
  const { offsetWidth: w, offsetHeight: h } = ui.hoverTip;
  const left = x + 14 + w > area.clientWidth ? Math.max(0, x - 14 - w) : x + 14;
  const top = y + 14 + h > area.clientHeight ? Math.max(0, y - 14 - h) : y + 14;
  ui.hoverTip.style.transform = `translate(${left}px, ${top}px)`;
  ui.map.style.cursor = "pointer";
};

let hoverFrame = 0;
ui.map.addEventListener("arcgisViewPointerMove", (event) => {
  const e = event.detail;
  if (e.pointerType !== "mouse") return;
  cancelAnimationFrame(hoverFrame);
  hoverFrame = requestAnimationFrame(async () => {
    const hits = await sheetsAtScreenPoint(e);
    if (hits.length === 0) {
      setHoverTip(null);
      return;
    }
    // 重なっている中で縮尺の大きい（範囲の小さい）図郭を代表にする
    const top = hits[0];
    setHighlight("hover", [top.attributes.OBJECTID]);
    setHoverTip({ attributes: top.attributes, more: hits.length - 1, x: e.x, y: e.y });
  });
});
ui.map.addEventListener("pointerleave", () => setHoverTip(null));

// ---------------------------------------------------------------------------
// 表示範囲の一覧
// ---------------------------------------------------------------------------
const loadPage = async (token) => {
  const rows = await fetchSheets({
    where: state.where,
    geometry: ui.map.extent,
    orderBy: ["scale_group", "ghzno"],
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
    ui.viewItem.description = t.inView(total);
    ui.emptyNotice.open = total === 0;
    await loadPage(token);
  } catch (error) {
    console.error(error);
    toast(t.loadError, "danger");
  } finally {
    if (token === state.token) ui.resultList.loading = false;
  }
};

// 続きを読み込む（ボタンを押したとき、または一覧の最後に近づいたとき）
let loadingMore = false;
const loadMore = async () => {
  if (loadingMore || ui.loadMore.hidden || state.loaded >= state.total) return;
  loadingMore = true;
  ui.loadMore.loading = true;
  try {
    await loadPage(state.token);
  } catch (error) {
    console.error(error);
  } finally {
    ui.loadMore.loading = false;
    loadingMore = false;
  }
  // パネルが縦に長く、読み込んだ後も一覧の最後が近い場合は続けて読み込む
  requestAnimationFrame(() => {
    if (sentinelNearView()) loadMore();
  });
};
ui.loadMore.addEventListener("click", loadMore);

// 無限スクロール：「さらに表示」ボタンはパネル下部に固定されて常に見えるので、
// 一覧の末尾 600px に重ねた透明な帯が見えたら読み込む（最後まで行く前に読み込みが始まる）
// （パネルのスクロール領域は Calcite の Shadow DOM 内にあり rootMargin が効かないため）
const sentinel = document.createElement("div");
sentinel.className = "scroll-sentinel";
sentinel.style.cssText = "height:600px;margin-top:-600px;flex:none;pointer-events:none;visibility:hidden";
sentinel.setAttribute("aria-hidden", "true");
ui.resultList.after(sentinel);
const sentinelNearView = () => {
  const r = sentinel.getBoundingClientRect();
  const panel = ui.viewItem.getBoundingClientRect();
  return r.height > 0 && r.top < panel.bottom && r.bottom > panel.top;
};
new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && loadMore()).observe(sentinel);

// 地図の移動が止まったら、表示範囲の一覧と、縮尺ごとの件数・年のグラフを更新
reactiveUtils.when(
  () => ui.map.stationary && ui.map.extent,
  () => {
    refreshList();
    filters.refreshStats();
  },
);

// ---------------------------------------------------------------------------
// 検索条件
// ---------------------------------------------------------------------------
const applyWhere = (where) => {
  state.where = where;
  if (layer.definitionExpression !== where) layer.definitionExpression = where;
  renderActiveFilters(ui.activeFilters, filters);
  popToViewList();
  refreshList();
};

// スマートフォンでは最初に結果パネルを閉じておく（地図を広く見せる）
if (isPhone()) shell.closePanelsOnPhone();
refreshList();
filters.refreshStats();
