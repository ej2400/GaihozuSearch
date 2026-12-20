// 日本語・英語の切り替え
// URL パラメータ ?lang=ja / ?lang=en（Experience Builder と同じ ?locale= も可）で指定。
// 指定がなければブラウザの言語（日本語なら ja、それ以外は en）。

const STRINGS = {
  ja: {
    appTitle: "外邦図デジタルアーカイブ",
    // ページ名は正式サイト（Hub）のメニューと同じく、日英共通の英語表記
    mapTitle: "Search by Map",
    listTitle: "Search by List",
    filters: "検索条件",
    results: "検索結果",
    reset: "条件をクリア",
    worldRegion: "上位地域",
    localRegion: "地域",
    scale: "縮尺",
    scaleLarge: "大縮尺",
    scaleMedium: "中縮尺",
    scaleSmall: "小縮尺",
    yearField: "年の種類",
    surveyYear: "測量年",
    printYear: "製版年",
    publicationYear: "出版年",
    yearRange: "年の範囲",
    includeUnknownYear: "年が不明のものも含める",
    code: "図幅番号（部分一致）",
    name: "図幅名（部分一致）",
    imageOnly: "画像があるものだけ",
    keyword: "ID・図幅番号・図幅名で検索",
    sort: "並び順",
    sortId: "ID 順",
    sortSurvey: "測量年（新しい順）",
    sortPublication: "出版年（新しい順）",
    showImage: "画像を表示",
    loadMore: "さらに表示",
    exportCsv: "CSV で保存",
    exporting: "CSV を作成中…",
    exported: (n) => `${n.toLocaleString("ja")} 件を CSV に保存しました`,
    count: (n) => `${n.toLocaleString("ja")} 件`,
    inView: (n) => `表示範囲に ${n.toLocaleString("ja")} 件`,
    noResults: "条件に合う外邦図はありません。",
    loadError: "データを読み込めませんでした。時間をおいて再度お試しください。",
    any: "すべて",
    unknown: "不明",
    // 縮尺区分の表記（レイヤーのドメインの「1:25,000 - 1:49,999」などを短く言い換える）
    scaleGroupNames: { 1: "1:2.5万より大", 2: "1:2.5万〜1:5万", 3: "1:5万〜1:10万", 4: "1:10万〜1:20万", 5: "1:20万〜1:100万", 6: "1:100万〜" },
    yes: "あり",
    no: "なし",
    image: "画像",
    id: "ID",
    mapSeriesCode: "図幅番号",
    mapTitle_: "図幅名",
    switchLanguage: "English",
    openList: "リストから探す",
    openMap: "地図から探す",
    zoomTo: "地図で表示",
    showFilters: "検索条件",
    showResults: "検索結果",
    selectAll: "すべて選択",
    sheetsAtPoint: (n) => `この地点の外邦図 ${n.toLocaleString("ja")} 件`,
    backToView: "表示範囲の一覧に戻る",
    hint: "地図をクリックすると、その地点を含む外邦図を一覧できます。図郭の色は縮尺を表します。",
    hoverMore: (n) => `ほか ${n} 件（クリックで一覧）`,
    copyLink: "画像のリンクをコピー",
    linkCopied: "リンクをコピーしました",
    details: "詳細",
    close: "閉じる",
    yearUnknownCount: (n) => `年が不明：${n.toLocaleString("ja")} 件`,
    activeFilters: "適用中の条件",
    excluding: (names) => `${names} を除く`,
    basemap: "背景地図",
    basemaps: { gray: "淡色（グレー）", antique: "アンティーク調", topo: "地形図", terrain: "陰影起伏", oceans: "海洋", imagery: "衛星画像", dark: "暗色" },
    inViewOfTotal: "地図の表示範囲の件数 / 全体の件数",
    legendInView: "表示範囲",
    legendTotal: "全体",
    sheetsWithCount: (n) => `${n.toLocaleString("ja")}`,
  },
  en: {
    appTitle: "Gaihozu Digital Archives",
    mapTitle: "Search by Map",
    listTitle: "Search by List",
    filters: "Search parameters",
    results: "Results",
    reset: "Clear",
    worldRegion: "World region",
    localRegion: "Local region",
    scale: "Scale",
    scaleLarge: "Large scale",
    scaleMedium: "Medium scale",
    scaleSmall: "Small scale",
    yearField: "Year type",
    surveyYear: "Survey year",
    printYear: "Year of printing plate",
    publicationYear: "Publication year",
    yearRange: "Year range",
    includeUnknownYear: "Include unknown years",
    code: "Map series code includes",
    name: "Map title includes",
    imageOnly: "Only sheets with map images",
    keyword: "Search by ID, map series code or title",
    sort: "Sort",
    sortId: "ID",
    sortSurvey: "Survey year (newest first)",
    sortPublication: "Publication year (newest first)",
    showImage: "View image",
    loadMore: "Show more",
    exportCsv: "Export CSV",
    exporting: "Creating CSV…",
    exported: (n) => `Exported ${n.toLocaleString("en")} records to CSV`,
    count: (n) => `${n.toLocaleString("en")} sheet${n === 1 ? "" : "s"}`,
    inView: (n) => `${n.toLocaleString("en")} sheet${n === 1 ? "" : "s"} in view`,
    noResults: "No map sheets match these conditions.",
    loadError: "Could not load the data. Please try again later.",
    any: "All",
    unknown: "Unknown",
    scaleGroupNames: { 1: "Larger than 1:25k", 2: "1:25k–1:50k", 3: "1:50k–1:100k", 4: "1:100k–1:200k", 5: "1:200k–1:1M", 6: "1:1M and smaller" },
    yes: "Yes",
    no: "No",
    image: "Image",
    id: "ID",
    mapSeriesCode: "Map series code",
    mapTitle_: "Map title",
    switchLanguage: "日本語",
    openList: "Search by List",
    openMap: "Search by Map",
    zoomTo: "Show on map",
    showFilters: "Filters",
    showResults: "Results",
    selectAll: "Select all",
    sheetsAtPoint: (n) => `${n.toLocaleString("en")} sheet${n === 1 ? "" : "s"} at this point`,
    backToView: "Back to sheets in view",
    hint: "Click the map to list every sheet covering that point. Outline colors show the map scale.",
    hoverMore: (n) => `and ${n} more (click to list)`,
    copyLink: "Copy image link",
    linkCopied: "Link copied",
    details: "Details",
    close: "Close",
    yearUnknownCount: (n) => `Unknown year: ${n.toLocaleString("en")}`,
    activeFilters: "Active filters",
    excluding: (names) => `excluding ${names}`,
    basemap: "Basemap",
    basemaps: { gray: "Light gray", antique: "Modern antique", topo: "Topographic", terrain: "Terrain", oceans: "Oceans", imagery: "Imagery", dark: "Dark gray" },
    inViewOfTotal: "Sheets in the map view / all sheets",
    legendInView: "In view",
    legendTotal: "All",
    sheetsWithCount: (n) => `${n.toLocaleString("en")}`,
  },
};

const pickLang = () => {
  const params = new URLSearchParams(location.search);
  const requested = (params.get("lang") ?? params.get("locale") ?? "").toLowerCase();
  if (requested.startsWith("ja")) return "ja";
  if (requested.startsWith("en")) return "en";
  return (navigator.language ?? "").toLowerCase().startsWith("ja") ? "ja" : "en";
};

export const LANG = pickLang();
export const t = STRINGS[LANG];

/** 同じページの別言語版の URL（他のパラメータは保つ） */
export const urlForLang = (lang, path = location.pathname) => {
  const params = new URLSearchParams(location.search);
  params.delete("locale");
  params.set("lang", lang);
  return `${path}?${params}${location.hash}`;
};

/** 別ページ（map.html / list.html）へのリンク。言語は引き継ぐ */
export const pageUrl = (file) => `${file}?lang=${LANG}`;

/** data-i18n 属性の要素に文言を入れ、<html lang> を設定する */
export const applyStaticText = () => {
  document.documentElement.lang = LANG;
  for (const el of document.querySelectorAll("[data-i18n]")) {
    const value = t[el.dataset.i18n];
    if (typeof value === "string") el.textContent = value;
  }
  for (const el of document.querySelectorAll("[data-i18n-attr]")) {
    // 例: data-i18n-attr="placeholder:keyword,label:keyword"
    for (const pair of el.dataset.i18nAttr.split(",")) {
      const [attr, key] = pair.split(":");
      if (typeof t[key] === "string") el.setAttribute(attr, t[key]);
    }
  }
};
