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
 *
 * 考え方：
 * - 詳しい図（大縮尺）ほど濃く、広い範囲の図（小縮尺）ほど明るくなるよう、明るさを一定の歩幅で変えている。
 *   色の見え方に個人差があっても「濃い＝詳しい図」という順序は読み取れる。
 * - 色相は 藍 → 紫 → 朱 → 黄土 → 緑 → 水色 と、古地図の彩色に近い落ち着いた顔料系の色にした。
 * - 隣り合う区分どうしは、色覚の多様性（P 型・D 型・T 型）を模擬しても見分けられることを検証済み。
 *   旧配色では 1:25,000 の赤と 1:50,000 の茶がほぼ同じ色に見えていた。
 * - 区分の名前と件数はボタンに文字で出ているので、色だけに頼らない。
 */
export const SCALE_COLORS = Object.freeze({
  1: "#2949ae", // 藍   〜1:24,999
  2: "#864d88", // 紫   1:25,000〜
  3: "#c94540", // 朱   1:50,000〜
  4: "#ae850f", // 黄土 1:100,000〜
  5: "#58b860", // 緑   1:200,000〜
  6: "#34c9d8", // 水色 1:1,000,000〜
  9: "#8a8a8a", // 不明
});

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
