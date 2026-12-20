// 図郭レイヤーへの問い合わせと、表示用の値への変換
import { CONFIG, FIELDS } from "./config.js";
import { LANG, t } from "./i18n.js";

const [FeatureLayer] = await $arcgis.import(["@arcgis/core/layers/FeatureLayer.js"]);

/** 地図でも一覧でも使う 1 つのレイヤー（地図では表示、一覧では問い合わせだけに使う） */
export const layer = new FeatureLayer({ url: CONFIG.layerUrl, outFields: FIELDS });

// ---------------------------------------------------------------------------
// ドメイン（コード値 → 名称）。地域名は日本語・英語で別フィールドになっている
// ---------------------------------------------------------------------------
const domainMaps = {};

const regionField = (base) => (LANG === "ja" ? base : `${base}_en`);

/** 起動時に 1 度呼ぶ。レイヤー定義を読み、ドメインを表引きできるようにする */
export const loadLayerInfo = async () => {
  await layer.load();
  for (const field of layer.fields) {
    if (field.domain?.type === "coded-value") {
      domainMaps[field.name] = new Map(field.domain.codedValues.map((cv) => [cv.code, cv.name]));
    }
  }
};

/** ドメインの選択肢 [{code, name}]（コード順） */
export const domainOptions = (fieldName) =>
  [...(domainMaps[fieldName] ?? new Map()).entries()].map(([code, name]) => ({ code, name })).sort((a, b) => a.code - b.code);

export const worldRegionOptions = () => domainOptions(regionField("world_region_name"));
export const localRegionOptions = () => domainOptions(regionField("local_region_name"));
export const scaleGroupOptions = () =>
  domainOptions("scale_group").map((o) => ({
    ...o,
    name: o.name === "Unknown" ? t.unknown : t.scaleGroupNames?.[o.code] ?? o.name,
    range: o.name, // 元の表記（ボタンの説明に使う）
  }));

/** 年のドメインから最小・最大年（不明を除く） */
export const yearBounds = (fieldName) => {
  const years = domainOptions(fieldName)
    .map((o) => o.code)
    .filter((y) => y !== CONFIG.unknownYear);
  return { min: Math.min(...years), max: Math.max(...years) };
};

/** 上位地域ごとに、データに実在する地域コードの一覧（地域の選択肢を絞るため） */
export const loadRegionPairs = async () => {
  const query = layer.createQuery();
  query.where = "1=1";
  query.groupByFieldsForStatistics = ["world_region_name_en", "local_region_name_en"];
  query.outStatistics = [{ statisticType: "count", onStatisticField: "OBJECTID", outStatisticFieldName: "n" }];
  query.returnGeometry = false;
  const { features } = await layer.queryFeatures(query);
  const pairs = new Map();
  for (const { attributes: a } of features) {
    if (!pairs.has(a.world_region_name_en)) pairs.set(a.world_region_name_en, new Set());
    pairs.get(a.world_region_name_en).add(a.local_region_name_en);
  }
  return pairs;
};

// ---------------------------------------------------------------------------
// 1 件の図郭を表示用の値にする
// ---------------------------------------------------------------------------
const yearText = (value) => (value === null || value === undefined || value === CONFIG.unknownYear ? t.unknown : String(value));
const textOrDash = (value) => (value === null || value === undefined || String(value).trim() === "" ? "—" : String(value));

export const describeSheet = (a) => ({
  id: a.ghzno,
  code: textOrDash(a.code),
  name: textOrDash(a.name),
  scale: textOrDash(a.scale),
  worldRegion: domainMaps[regionField("world_region_name")]?.get(a[regionField("world_region_name")]) ?? "—",
  localRegion: domainMaps[regionField("local_region_name")]?.get(a[regionField("local_region_name")]) ?? "—",
  surveyYear: yearText(a.survey_year),
  printYear: yearText(a.print_year),
  publicationYear: yearText(a.publication_year),
  hasImage: a.ghzno_isMatchedimagefile === 1,
  imageUrl: a.url || CONFIG.imageViewerUrl(a.ghzno),
  thumbnailUrl: CONFIG.thumbnailUrl(a.ghzno),
});

/** 表示・CSV の項目（見出しと値） */
export const sheetRows = (s) => [
  [t.id, s.id],
  [t.mapSeriesCode, s.code],
  [t.mapTitle_, s.name],
  [t.worldRegion, s.worldRegion],
  [t.localRegion, s.localRegion],
  [t.scale, s.scale],
  [t.surveyYear, s.surveyYear],
  [t.printYear, s.printYear],
  [t.publicationYear, s.publicationYear],
  [t.image, s.hasImage ? t.yes : t.no],
];

// ---------------------------------------------------------------------------
// 問い合わせ
// ---------------------------------------------------------------------------
/** 条件に合う件数 */
export const countSheets = async ({ where, geometry = null }) => {
  const query = layer.createQuery();
  query.where = where;
  if (geometry) query.geometry = geometry;
  return layer.queryFeatureCount(query);
};

/** フィールドの値ごとの件数 Map(value → count) */
export const countBy = async (field, where, geometry = null) => {
  const query = layer.createQuery();
  query.where = where;
  if (geometry) query.geometry = geometry;
  query.groupByFieldsForStatistics = [field];
  query.outStatistics = [{ statisticType: "count", onStatisticField: "OBJECTID", outStatisticFieldName: "n" }];
  query.returnGeometry = false;
  const { features } = await layer.queryFeatures(query);
  return new Map(features.map(({ attributes }) => [attributes[field], attributes.n]));
};

/** 条件に合う図郭（ページ単位） */
export const fetchSheets = async ({ where, geometry = null, orderBy = ["ghzno"], start = 0, num = 50 }) => {
  const query = layer.createQuery();
  query.where = where;
  if (geometry) query.geometry = geometry;
  query.outFields = FIELDS;
  query.orderByFields = orderBy;
  query.start = start;
  query.num = num;
  query.returnGeometry = false;
  const { features } = await layer.queryFeatures(query);
  return features.map((f) => f.attributes);
};

/** 条件に合う全件（CSV 用）。サービスの上限ごとに分けて取得する */
export const fetchAllSheets = async ({ where, orderBy }, onProgress) => {
  const total = await countSheets({ where });
  const all = [];
  for (let start = 0; start < total; start += CONFIG.exportPageSize) {
    all.push(...(await fetchSheets({ where, orderBy, start, num: CONFIG.exportPageSize })));
    onProgress?.(all.length, total);
  }
  return all;
};
