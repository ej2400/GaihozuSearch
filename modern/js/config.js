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
 * 大縮尺（詳しい図）ほど暖色、小縮尺ほど寒色。不明は灰色。
 */
export const SCALE_COLORS = Object.freeze({
  1: "#b2182b",
  2: "#e66101",
  3: "#8c510a",
  4: "#1b7837",
  5: "#2166ac",
  6: "#5e3c99",
  9: "#7f7f7f",
});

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
