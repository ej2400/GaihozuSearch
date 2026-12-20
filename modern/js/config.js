// 設定値（データは Experience Builder 版と同じ図郭レイヤー zukaku_th）
export const CONFIG = Object.freeze({
  layerUrl: "https://services1.arcgis.com/qvPIahekAMWThrhc/arcgis/rest/services/zukaku_th/FeatureServer/0",
  /** サムネイル画像（研究室の NAS） */
  thumbnailUrl: (id) => `https://qnape502fg.myqnapcloud.com/gaihozu_Tohoku_thumnails/${encodeURIComponent(id)}.jpg`,
  /** 「画像を表示」のリンク先。データの url フィールドが空のときに使う */
  imageViewerUrl: (id) => `https://nakaya-geolab.com/GaihozuTiles/?imageid=${encodeURIComponent(id)}.jpg`,

  /** 年の値が不明のときの値 */
  unknownYear: -9999,

  /** 初期表示（Experience Builder 版と同じく東アジア〜東南アジア） */
  initialCenter: [107.2, 12.5],
  initialScale: 36_978_595,

  /** 地図ページの縮尺の初期選択（Experience Builder 版と同じ。6 = 1:1,000,000 以上、9 = 不明 は含めない） */
  mapDefaultScales: Object.freeze([1, 2, 3, 4, 5]),

  /** 地図の右側リストの 1 回の読み込み件数 */
  mapListPageSize: 50,
  /** 一覧ページの 1 回の読み込み件数 */
  listPageSize: 24,
  /** CSV 出力時の 1 回の問い合わせ件数（サービスの上限） */
  exportPageSize: 2000,

  /** これ以下の画面幅ではパネルを地図に重ねる */
  phoneMaxWidth: 768,
});

/**
 * 縮尺区分ごとの色（地図の枠線と、検索条件の凡例を兼ねたボタンで共通）。
 * 正式サイト（Hub）の配色に合わせ、大縮尺＝暗い赤、中縮尺＝暗い青（サイトのヘッダーの青）、
 * 小縮尺＝灰色の 3 段階。小縮尺の図は範囲が広く目立つので、薄めの灰色にする。同じ段階の中は濃淡で区別する（濃いほど大縮尺）。
 */
export const SCALE_COLORS = Object.freeze({
  1: "#9b1c1f", // 大縮尺   〜1:24,999
  2: "#05466c", // 中縮尺   1:25,000〜1:49,999（Hub ヘッダー 2 段目の青）
  3: "#005e95", // 中縮尺   1:50,000〜1:99,999（Hub ヘッダー 1 段目の青）
  4: "#4f86b0", // 中縮尺   1:100,000〜1:199,999
  5: "#808080", // 小縮尺   1:200,000〜1:999,999（範囲が広く目立つので薄めに）
  6: "#a0a0a0", // 小縮尺   1:1,000,000〜
  9: "#9a9a9a", // 不明（破線）
});

/** 縮尺区分の 3 段階（検索条件の縮尺ボタンの見出し） */
export const SCALE_LEVELS = Object.freeze([
  Object.freeze({ key: "scaleLarge", codes: Object.freeze([1]) }),
  Object.freeze({ key: "scaleMedium", codes: Object.freeze([2, 3, 4]) }),
  Object.freeze({ key: "scaleSmall", codes: Object.freeze([5, 6]) }),
]);

/** 地図の図郭の枠線の太さ（px） */
export const OUTLINE_WIDTH = 0.5;


/**
 * 切り替えられる背景地図（最初の 1 つが既定）。
 * 既定は、古地図のアーカイブに合う紙のような色合いの「アンティーク調」。
 * id は ArcGIS の既定の背景地図名、item は ArcGIS Online の公開背景地図（Web マップ）の ID。
 * dark: 暗い背景地図。図郭の枠線に白い縁取りを付けて見やすくする。
 */
/** 選んだ背景地図を覚えておくキー（地図ページで選ぶと、一覧ページの位置図にも使う） */
export const BASEMAP_STORAGE_KEY = "gaihozuSearch.basemap";

export const BASEMAPS = Object.freeze([
  { key: "antique", item: "fab5d5b9c99448baa1a392bdd4f9d05b" },
  { key: "gray", id: "gray-vector" },
  { key: "topo", id: "topo-vector" },
  { key: "terrain", id: "terrain" },
  { key: "oceans", id: "oceans" },
  { key: "imagery", id: "hybrid", dark: true },
  { key: "dark", id: "dark-gray-vector", dark: true },
]);

/** 一覧・CSV で使うフィールド */
export const FIELDS = Object.freeze([
  "OBJECTID",
  "ghzno",
  "code",
  "name",
  "scale",
  "scale_group",
  "world_region_name",
  "world_region_name_en",
  "local_region_name",
  "local_region_name_en",
  "survey_year",
  "print_year",
  "publication_year",
  "ghzno_isMatchedimagefile",
  "url",
]);
