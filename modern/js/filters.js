// 検索条件パネル（地図・一覧で共通）
// 条件が変わるたびに onChange(where) を呼ぶ。where は図郭レイヤーへの問い合わせ条件（SQL）。
import { CONFIG } from "./config.js";
import { localRegionOptions, loadRegionPairs, scaleGroupOptions, worldRegionOptions, yearBounds } from "./data.js";
import { t } from "./i18n.js";

const YEAR_FIELDS = [
  { field: "survey_year", label: () => t.surveyYear },
  { field: "print_year", label: () => t.printYear },
  { field: "publication_year", label: () => t.publicationYear },
];

const sqlText = (value) => value.replaceAll("'", "''");
const create = (tag, props = {}) => Object.assign(document.createElement(tag), props);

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

const selectedCodes = (box) => [...box.querySelectorAll("calcite-combobox-item")].filter((i) => i.selected).map((i) => Number(i.value));

const debounce = (fn, ms) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
};

/**
 * @param {HTMLElement} container 条件パネルを描画する要素
 * @param {(where: string) => void} onChange
 * @param {{ defaultScales?: number[] }} [options] 縮尺の初期選択（「条件をクリア」でもこの状態に戻る）
 * @returns {{ where: () => string, reset: () => void }}
 */
export const createFilters = async (container, onChange, { defaultScales = [] } = {}) => {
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

  // ---- 縮尺 ----
  const defaultScaleSet = new Set(defaultScales.map(String));
  const scaleBox = combobox(t.any, scaleGroupOptions());
  scaleBox.label = t.scale;
  const selectDefaultScales = () => {
    for (const item of scaleBox.querySelectorAll("calcite-combobox-item")) item.selected = defaultScaleSet.has(item.value);
  };
  selectDefaultScales();

  // ---- 年 ----
  const yearType = create("calcite-segmented-control", { width: "full", scale: "s" });
  for (const [i, { field, label: text }] of YEAR_FIELDS.entries()) {
    yearType.append(create("calcite-segmented-control-item", { value: field, textContent: text(), checked: i === 0 }));
  }
  const slider = create("calcite-slider", { labelHandles: true, step: 1, label: t.yearRange });
  const includeUnknown = create("calcite-checkbox", { checked: true });
  const unknownLabel = create("calcite-label", { layout: "inline" });
  unknownLabel.append(includeUnknown, t.includeUnknownYear);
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

  container.replaceChildren(
    block(t.image, imageLabel),
    block(t.worldRegion, label(t.worldRegion, worldBox), label(t.localRegion, localBox)),
    block(t.scale, scaleBox),
    block(t.yearRange, label(t.yearField, yearType), label(t.yearRange, slider), unknownLabel),
    block(`${t.mapSeriesCode}・${t.mapTitle_}`, label(t.code, codeInput), label(t.name, nameInput)),
    (() => {
      const wrap = create("div", { className: "filter-footer" });
      wrap.append(resetButton);
      return wrap;
    })(),
  );

  // ---- where 句 ----
  const where = () => {
    const parts = [];
    if (imageOnly.checked) parts.push("ghzno_isMatchedimagefile = 1");
    const worlds = selectedCodes(worldBox);
    if (worlds.length) parts.push(`world_region_name_en IN (${worlds.join(",")})`);
    const locals = selectedCodes(localBox);
    if (locals.length) parts.push(`local_region_name_en IN (${locals.join(",")})`);
    const scales = selectedCodes(scaleBox);
    if (scales.length) parts.push(`scale_group IN (${scales.join(",")})`);

    const field = yearType.value;
    const from = Number(slider.minValue);
    const to = Number(slider.maxValue);
    const narrowed = from > bounds.min || to < bounds.max;
    if (narrowed) {
      const range = `${field} BETWEEN ${from} AND ${to}`;
      parts.push(includeUnknown.checked ? `(${range} OR ${field} = ${CONFIG.unknownYear})` : range);
    } else if (!includeUnknown.checked) {
      parts.push(`${field} <> ${CONFIG.unknownYear}`);
    }

    const code = codeInput.value.trim();
    if (code) parts.push(`UPPER(code) LIKE '%${sqlText(code.toUpperCase())}%'`);
    const name = nameInput.value.trim();
    if (name) parts.push(`UPPER(name) LIKE '%${sqlText(name.toUpperCase())}%'`);

    return parts.length ? parts.join(" AND ") : "1=1";
  };

  const emit = () => onChange(where());
  const emitSoon = debounce(emit, 400);

  imageOnly.addEventListener("calciteSwitchChange", emit);
  worldBox.addEventListener("calciteComboboxChange", () => {
    refreshLocalOptions();
    emit();
  });
  localBox.addEventListener("calciteComboboxChange", emit);
  scaleBox.addEventListener("calciteComboboxChange", emit);
  yearType.addEventListener("calciteSegmentedControlChange", () => {
    resetSlider();
    emit();
  });
  slider.addEventListener("calciteSliderChange", emit);
  includeUnknown.addEventListener("calciteCheckboxChange", emit);
  codeInput.addEventListener("calciteInputTextInput", emitSoon);
  nameInput.addEventListener("calciteInputTextInput", emitSoon);

  const reset = () => {
    imageOnly.checked = true;
    for (const i of worldBox.querySelectorAll("calcite-combobox-item")) i.selected = false;
    selectDefaultScales();
    setComboboxOptions(localBox, localRegionOptions());
    yearType.value = YEAR_FIELDS[0].field;
    for (const item of yearType.querySelectorAll("calcite-segmented-control-item")) item.checked = item.value === YEAR_FIELDS[0].field;
    resetSlider();
    includeUnknown.checked = true;
    codeInput.value = "";
    nameInput.value = "";
    emit();
  };
  resetButton.addEventListener("click", reset);

  await customElements.whenDefined("calcite-segmented-control");
  await yearType.componentOnReady?.();
  resetSlider();
  return { where, reset };
};
