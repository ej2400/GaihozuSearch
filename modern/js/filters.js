// 検索条件パネル（地図・一覧で共通）
// 条件が変わるたびに onChange(where) を呼ぶ。where は図郭レイヤーへの問い合わせ条件（SQL）。
//
// わかりやすさのための工夫
// - 縮尺は色付きのボタン（地図の枠線の色と同じ＝凡例を兼ねる）。件数も表示
// - 年は分布のグラフの上で範囲を選ぶ
// - 適用中の条件はチップとして結果の上に出し、× で個別に外せる（renderActiveFilters）
import { CONFIG, SCALE_COLORS, SCALE_LEVELS } from "./config.js";
import { countBy, localRegionOptions, loadRegionPairs, scaleGroupOptions, worldRegionOptions, yearBounds } from "./data.js";
import { t } from "./i18n.js";

const YEAR_FIELDS = [
  { field: "survey_year", label: () => t.surveyYear },
  { field: "print_year", label: () => t.printYear },
  { field: "publication_year", label: () => t.publicationYear },
];

const sqlText = (value) => value.replaceAll("'", "''");
const create = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const svg = (tag, attrs = {}) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

const block = (heading, ...children) => {
  const b = create("calcite-block", { heading, expanded: true });
  b.append(...children);
  return b;
};

const label = (text, control) => {
  const l = create("calcite-label");
  l.append(text, control);
  return l;
};

const combobox = (placeholder, options) => {
  const box = create("calcite-combobox", { selectionMode: "multiple", placeholder, label: placeholder, scale: "m" });
  box.setAttribute("clear-disabled", "");
  setComboboxOptions(box, options);
  return box;
};

const setComboboxOptions = (box, options, keep = new Set()) => {
  box.replaceChildren(
    ...options.map(({ code, name }) =>
      create("calcite-combobox-item", { value: String(code), heading: name, selected: keep.has(String(code)) }),
    ),
  );
};

const selectedItems = (box) => [...box.querySelectorAll("calcite-combobox-item")].filter((i) => i.selected);
const selectedCodes = (box) => selectedItems(box).map((i) => Number(i.value));

const debounce = (fn, ms) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
};

const joinWhere = (parts) => (parts.length ? parts.join(" AND ") : "1=1");

/**
 * @param {HTMLElement} container 条件パネルを描画する要素
 * @param {(where: string) => void} onChange
 * @param {{ defaultScales?: number[], viewGeometry?: () => object }} [options]
 *   defaultScales: 縮尺の初期選択（「条件をクリア」でもこの状態に戻る）。空ならすべて
 *   viewGeometry: 地図の表示範囲を返す関数。渡すと件数とグラフを「表示範囲 / 全体」で表示する
 */
export const createFilters = async (container, onChange, { defaultScales = [], viewGeometry = null } = {}) => {
  const regionPairs = await loadRegionPairs();

  // ---- 画像の有無 ----
  const imageOnly = create("calcite-switch", { checked: true });
  const imageLabel = create("calcite-label", { layout: "inline-space-between" });
  imageLabel.append(t.imageOnly, imageOnly);

  // ---- 地域 ----
  const worldBox = combobox(t.any, worldRegionOptions());
  const localBox = combobox(t.any, localRegionOptions());
  const refreshLocalOptions = () => {
    const worlds = selectedCodes(worldBox);
    const keep = new Set(selectedCodes(localBox).map(String));
    const allowed = worlds.length ? new Set(worlds.flatMap((w) => [...(regionPairs.get(w) ?? [])])) : null;
    const options = localRegionOptions().filter((o) => !allowed || allowed.has(o.code));
    setComboboxOptions(localBox, options, keep);
  };

  // ---- 縮尺（色付きボタン。地図の凡例を兼ねる） ----
  const scaleOptions = scaleGroupOptions();
  const allScales = scaleOptions.map((o) => o.code);
  const initialScales = defaultScales.length ? defaultScales : allScales;
  const scaleList = create("div", { className: "scale-chips", role: "group" });
  scaleList.setAttribute("aria-label", t.scale);
  const scaleButtons = new Map();
  for (const { code, name, range } of scaleOptions) {
    const button = create("button", { type: "button", className: "scale-chip", title: range });
    button.style.setProperty("--chip-color", SCALE_COLORS[code] ?? "#7f7f7f");
    const swatch = create("span", { className: "scale-chip-swatch" });
    swatch.setAttribute("aria-hidden", "true");
    // 表記は data.js で「1:5万〜1:10万」のように短くしてある（元の範囲はボタンのツールチップに）
    const text = create("span", { className: "scale-chip-label", textContent: name });
    const count = create("span", { className: "scale-chip-count" });
    button.append(swatch, text, count);
    button.dataset.code = String(code);
    scaleButtons.set(code, { button, count });
    // 大・中・小の見出しを、その段階の最初の区分の前に入れる
    const level = SCALE_LEVELS.find((l) => l.codes[0] === code);
    if (level) scaleList.append(create("div", { className: "scale-level", textContent: t[level.key] }));
    else if (code === 9) scaleList.append(create("div", { className: "scale-level scale-level-gap" }));
    scaleList.append(button);
  }
  const setScales = (codes) => {
    const set = new Set(codes);
    for (const [code, { button }] of scaleButtons) button.setAttribute("aria-pressed", String(set.has(code)));
  };
  const selectedScales = () => allScales.filter((c) => scaleButtons.get(c).button.getAttribute("aria-pressed") === "true");
  setScales(initialScales);
  const selectAllScales = create("calcite-button", { appearance: "transparent", scale: "s", textContent: t.selectAll, iconStart: "check-square" });

  // ---- 年（分布のグラフ＋範囲スライダー） ----
  const yearType = create("calcite-segmented-control", { width: "full", scale: "s" });
  for (const [i, { field, label: text }] of YEAR_FIELDS.entries()) {
    yearType.append(create("calcite-segmented-control-item", { value: field, textContent: text(), checked: i === 0 }));
  }
  const histogram = svg("svg", { class: "year-histogram", viewBox: "0 0 100 40", preserveAspectRatio: "none", "aria-hidden": "true" });
  const slider = create("calcite-slider", { labelHandles: true, step: 1, label: t.yearRange });
  const includeUnknown = create("calcite-checkbox", { checked: true });
  const unknownLabel = create("calcite-label", { layout: "inline" });
  const unknownText = create("span", { textContent: t.includeUnknownYear });
  const unknownCount = create("span", { className: "unknown-count" });
  unknownLabel.append(includeUnknown, unknownText, unknownCount);
  let bounds = { min: 0, max: 0 };
  const resetSlider = () => {
    bounds = yearBounds(yearType.value);
    Object.assign(slider, { min: bounds.min, max: bounds.max, minValue: bounds.min, maxValue: bounds.max });
  };

  // ---- 図幅番号・図幅名 ----
  const codeInput = create("calcite-input-text", { clearable: true, placeholder: "", label: t.code });
  const nameInput = create("calcite-input-text", { clearable: true, placeholder: "", label: t.name });

  // ---- 条件をクリア ----
  const resetButton = create("calcite-button", { appearance: "outline", width: "full", iconStart: "reset", textContent: t.reset });

  const scaleBlock = block(t.scale, scaleList);
  selectAllScales.slot = "actions-end";
  scaleBlock.append(selectAllScales);

  const yearWrap = create("div", { className: "year-chart" });
  // 地図ページだけ、濃い棒と薄い棒の意味を示す
  const histogramLegend = create("div", { className: "histogram-legend" });
  if (viewGeometry) {
    histogramLegend.append(
      create("span", { className: "swatch value" }), t.legendInView,
      create("span", { className: "swatch total" }), t.legendTotal,
    );
  } else histogramLegend.hidden = true;
  yearWrap.append(histogram, histogramLegend, slider);

  container.replaceChildren(
    block(t.image, imageLabel),
    scaleBlock,
    block(t.yearRange, label(t.yearField, yearType), yearWrap, unknownLabel),
    block(t.worldRegion, label(t.worldRegion, worldBox), label(t.localRegion, localBox)),
    block(`${t.mapSeriesCode}・${t.mapTitle_}`, label(t.code, codeInput), label(t.name, nameInput)),
    (() => {
      const wrap = create("div", { className: "filter-footer" });
      wrap.append(resetButton);
      return wrap;
    })(),
  );

  // ---- where 句（各条件を部品ごとに作る。件数の集計では一部を除いて使う） ----
  const clauses = () => {
    const c = {};
    if (imageOnly.checked) c.image = "ghzno_isMatchedimagefile = 1";
    const worlds = selectedCodes(worldBox);
    if (worlds.length) c.world = `world_region_name_en IN (${worlds.join(",")})`;
    const locals = selectedCodes(localBox);
    if (locals.length) c.local = `local_region_name_en IN (${locals.join(",")})`;
    const scales = selectedScales();
    if (scales.length === 0) c.scale = "1=0";
    else if (scales.length < allScales.length) c.scale = `scale_group IN (${scales.join(",")})`;

    const field = yearType.value;
    const from = Number(slider.minValue);
    const to = Number(slider.maxValue);
    if (from > bounds.min || to < bounds.max) {
      const range = `${field} BETWEEN ${from} AND ${to}`;
      c.year = includeUnknown.checked ? `(${range} OR ${field} = ${CONFIG.unknownYear})` : range;
    } else if (!includeUnknown.checked) {
      c.year = `${field} <> ${CONFIG.unknownYear}`;
    }

    const code = (codeInput.value ?? "").trim();
    if (code) c.code = `UPPER(code) LIKE '%${sqlText(code.toUpperCase())}%'`;
    const name = (nameInput.value ?? "").trim();
    if (name) c.name = `UPPER(name) LIKE '%${sqlText(name.toUpperCase())}%'`;
    return c;
  };

  const where = () => joinWhere(Object.values(clauses()));
  const whereWithout = (key) => joinWhere(Object.entries(clauses()).filter(([k]) => k !== key).map(([, v]) => v));

  // ---- 縮尺ごとの件数・年の分布 ----
  // viewGeometry があるとき（地図ページ）は「表示範囲の件数 / 全体の件数」を出す。
  // 全体の件数は条件が変わったときだけ数え直し、地図を動かしたときは表示範囲の分だけ問い合わせる。
  const totalsCache = new Map();
  const countWithCache = async (field, where) => {
    const key = `${field}|${where}`;
    if (!totalsCache.has(key)) totalsCache.set(key, countBy(field, where).catch((e) => (totalsCache.delete(key), Promise.reject(e))));
    return totalsCache.get(key);
  };
  const fmt = (n) => (n ?? 0).toLocaleString();

  let statsToken = 0;
  const refreshStats = async () => {
    const token = ++statsToken;
    const field = yearType.value;
    const geometry = viewGeometry?.() ?? null;
    try {
      const [scaleTotals, yearTotals, scaleInView, yearInView] = await Promise.all([
        countWithCache("scale_group", whereWithout("scale")),
        countWithCache(field, whereWithout("year")),
        geometry ? countBy("scale_group", whereWithout("scale"), geometry) : null,
        geometry ? countBy(field, whereWithout("year"), geometry) : null,
      ]);
      if (token !== statsToken) return;
      for (const [code, { button, count }] of scaleButtons) {
        const total = scaleTotals.get(code) ?? 0;
        const inView = scaleInView ? (scaleInView.get(code) ?? 0) : null;
        count.textContent = inView === null ? fmt(total) : `${fmt(inView)} / ${fmt(total)}`;
        count.title = inView === null ? "" : t.inViewOfTotal;
        button.classList.toggle("is-empty", (inView ?? total) === 0);
      }
      drawHistogram(yearTotals, yearInView);
      const unknownTotal = yearTotals.get(CONFIG.unknownYear) ?? 0;
      const unknownInView = yearInView ? (yearInView.get(CONFIG.unknownYear) ?? 0) : null;
      unknownCount.textContent = unknownInView === null ? `（${fmt(unknownTotal)}）` : `（${fmt(unknownInView)} / ${fmt(unknownTotal)}）`;
    } catch (error) {
      console.error(error);
    }
  };

  let lastCounts = { totals: new Map(), inView: null };
  /** 全体の件数を薄い棒、表示範囲の件数を濃い棒で重ねる（地図ページ以外は全体のみ） */
  const drawHistogram = (totals = lastCounts.totals, inView = lastCounts.inView) => {
    lastCounts = { totals, inView };
    const span = bounds.max - bounds.min + 1;
    const inBounds = (y) => y !== CONFIG.unknownYear && y >= bounds.min && y <= bounds.max;
    const totalValues = [...totals.entries()].filter(([y]) => inBounds(y));
    const max = Math.max(1, ...totalValues.map(([, n]) => n));
    const from = Number(slider.minValue);
    const to = Number(slider.maxValue);
    const w = 100 / span;
    // 少ない年も見えるよう平方根で高さを決める（全体と表示範囲で同じ物差し）
    const height = (n) => Math.max(1.5, (Math.sqrt(n) / Math.sqrt(max)) * 40);
    const bar = (year, n, className, label) => {
      const h = height(n);
      const rect = svg("rect", { x: (year - bounds.min) * w, y: 40 - h, width: Math.max(w * 0.85, 0.4), height: h });
      rect.setAttribute("class", className);
      rect.classList.toggle("in-range", year >= from && year <= to);
      const title = svg("title");
      title.textContent = label;
      rect.append(title);
      return rect;
    };
    const bars = [];
    for (const [year, n] of totalValues) {
      const v = inView?.get(year) ?? 0;
      const label = inView ? `${year}: ${fmt(v)} / ${fmt(n)}` : `${year}: ${fmt(n)}`;
      bars.push(bar(year, n, inView ? "total" : "value", label));
      if (inView && v > 0) bars.push(bar(year, v, "value", label));
    }
    histogram.replaceChildren(...bars);
  };

  const emit = () => {
    onChange(where());
    refreshStats();
  };
  const emitSoon = debounce(emit, 400);

  imageOnly.addEventListener("calciteSwitchChange", emit);
  worldBox.addEventListener("calciteComboboxChange", () => {
    refreshLocalOptions();
    emit();
  });
  localBox.addEventListener("calciteComboboxChange", emit);
  scaleList.addEventListener("click", (event) => {
    const button = event.target.closest("button.scale-chip");
    if (!button) return;
    button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
    emit();
  });
  selectAllScales.addEventListener("click", () => {
    setScales(allScales);
    emit();
  });
  yearType.addEventListener("calciteSegmentedControlChange", () => {
    resetSlider();
    emit();
  });
  slider.addEventListener("calciteSliderInput", () => drawHistogram());
  slider.addEventListener("calciteSliderChange", emit);
  includeUnknown.addEventListener("calciteCheckboxChange", emit);
  codeInput.addEventListener("calciteInputTextInput", emitSoon);
  nameInput.addEventListener("calciteInputTextInput", emitSoon);

  const resetYear = () => {
    yearType.value = YEAR_FIELDS[0].field;
    for (const item of yearType.querySelectorAll("calcite-segmented-control-item")) item.checked = item.value === YEAR_FIELDS[0].field;
    resetSlider();
    includeUnknown.checked = true;
  };

  const reset = () => {
    imageOnly.checked = true;
    for (const i of worldBox.querySelectorAll("calcite-combobox-item")) i.selected = false;
    setComboboxOptions(localBox, localRegionOptions());
    setScales(initialScales);
    resetYear();
    codeInput.value = "";
    nameInput.value = "";
    emit();
  };
  resetButton.addEventListener("click", reset);

  /** 適用中の条件 [{ label, clear }]（初期状態と違うものだけ） */
  const active = () => {
    const items = [];
    if (!imageOnly.checked) items.push({ label: `${t.image}: ${t.any}`, clear: () => (imageOnly.checked = true) });
    for (const item of selectedItems(worldBox)) {
      items.push({ label: item.heading, clear: () => ((item.selected = false), refreshLocalOptions()) });
    }
    for (const item of selectedItems(localBox)) items.push({ label: item.heading, clear: () => (item.selected = false) });
    const scales = selectedScales();
    const initial = new Set(initialScales);
    if (scales.length !== initial.size || scales.some((s) => !initial.has(s))) {
      // 選んだものが半分より多いときは「除いたもの」を示すほうが短く分かりやすい
      const chosen = scaleOptions.filter((o) => scales.includes(o.code)).map((o) => o.name);
      const excluded = scaleOptions.filter((o) => !scales.includes(o.code)).map((o) => o.name);
      const text = chosen.length === 0 ? "—" : chosen.length > allScales.length / 2 ? t.excluding(excluded.join(", ")) : chosen.join(", ");
      items.push({ label: `${t.scale}: ${text}`, clear: () => setScales(initialScales) });
    }
    const from = Number(slider.minValue);
    const to = Number(slider.maxValue);
    const yearLabel = YEAR_FIELDS.find((f) => f.field === yearType.value)?.label() ?? "";
    if (from > bounds.min || to < bounds.max || !includeUnknown.checked) {
      const range = from > bounds.min || to < bounds.max ? `${from}–${to}` : `${bounds.min}–${bounds.max}`;
      items.push({ label: `${yearLabel}: ${range}${includeUnknown.checked ? "" : ` (${t.unknown} ×)`}`, clear: resetYear });
    }
    if (codeInput.value.trim()) items.push({ label: `${t.mapSeriesCode}: ${codeInput.value.trim()}`, clear: () => (codeInput.value = "") });
    if (nameInput.value.trim()) items.push({ label: `${t.mapTitle_}: ${nameInput.value.trim()}`, clear: () => (nameInput.value = "") });
    return items.map((item) => ({ ...item, clear: () => (item.clear(), emit()) }));
  };

  await customElements.whenDefined("calcite-segmented-control");
  await yearType.componentOnReady?.();
  resetSlider();
  // Calcite の部品が準備できる前に値を読むと undefined になるため、ここで待つ
  await Promise.all([codeInput, nameInput, yearType, slider, includeUnknown].map((el) => el.componentOnReady?.()));
  refreshStats();
  /** 件数とグラフを数え直す（地図を動かしたときに呼ぶ） */
  return { where, reset, active, refreshStats };
};

/** 適用中の条件をチップで表示する（× で外せる） */
export const renderActiveFilters = (container, filters) => {
  const items = filters.active();
  container.hidden = items.length === 0;
  container.replaceChildren(
    ...items.map(({ label: text, clear }) => {
      const chip = create("calcite-chip", { closable: true, scale: "s", label: text, textContent: text });
      chip.addEventListener("calciteChipClose", clear, { once: true });
      return chip;
    }),
  );
};
