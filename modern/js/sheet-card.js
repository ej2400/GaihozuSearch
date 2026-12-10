// 図郭 1 件の表示部品（地図のポップアップ・一覧のカードで共通）
import { SCALE_COLORS } from "./config.js";
import { describeSheet, sheetRows } from "./data.js";
import { t } from "./i18n.js";

const create = (tag, props = {}) => Object.assign(document.createElement(tag), props);

export const thumbnail = (sheet, className = "") => {
  const img = create("img", {
    src: sheet.thumbnailUrl,
    alt: `${sheet.id} ${sheet.name !== "—" ? sheet.name : ""}`.trim(),
    loading: "lazy",
    decoding: "async",
    className,
    width: 480,
    height: 368,
  });
  // サムネイルがない図郭は枠だけ残す
  img.addEventListener("error", () => img.classList.add("thumb-missing"), { once: true });
  return img;
};

export const imageButton = (sheet, props = {}) =>
  create("calcite-button", {
    href: sheet.imageUrl,
    target: "_blank",
    rel: "noopener",
    iconStart: "image",
    textContent: t.showImage,
    disabled: !sheet.hasImage,
    ...props,
  });

/** 項目の一覧（dl） */
export const metadataList = (sheet, keys = null) => {
  const dl = create("dl", { className: "sheet-meta" });
  for (const [label, value] of sheetRows(sheet)) {
    if (keys && !keys.includes(label)) continue;
    dl.append(create("dt", { textContent: label }), create("dd", { textContent: value }));
  }
  return dl;
};

/**
 * 地図のポップアップの中身。
 * ポップアップはコンポーネントの内側（Shadow DOM）に描かれ、ページの CSS が届かないので、
 * 見た目は style 属性で直接指定する。
 */
export const popupContent = (attributes) => {
  const sheet = describeSheet(attributes);
  const root = create("div");
  root.style.cssText = "display:grid;gap:12px;";

  const link = create("a", { href: sheet.imageUrl, target: "_blank", rel: "noopener" });
  const img = thumbnail(sheet);
  img.style.cssText = "display:block;width:100%;height:150px;object-fit:contain;border-radius:4px;background:#f3f3f3;";
  link.append(img);

  const dl = metadataList(sheet);
  dl.style.cssText = "display:grid;grid-template-columns:max-content 1fr;gap:4px 12px;margin:0;font-size:13px;";
  for (const dt of dl.querySelectorAll("dt")) dt.style.color = "#6a6a6a";
  for (const dd of dl.querySelectorAll("dd")) dd.style.margin = "0";

  root.append(link, imageButton(sheet, { width: "full" }), dl);
  return root;
};

/**
 * 一覧ページのカード
 * @param {object} attributes
 * @param {(attributes: object) => void} [onOpen] サムネイル・題名をクリックしたときに詳細を開く
 */
export const listCard = (attributes, onOpen) => {
  const sheet = describeSheet(attributes);
  const card = create("article", { className: "sheet-card" });
  card.style.setProperty("--chip-color", SCALE_COLORS[attributes.scale_group] ?? "#7f7f7f");

  const media = create("button", { type: "button", className: "sheet-card-media" });
  media.setAttribute("aria-label", `${t.details}: ${sheet.id}`);
  media.append(thumbnail(sheet));
  media.addEventListener("click", () => onOpen?.(attributes));

  const title = create("button", { type: "button", className: "sheet-card-title", textContent: sheet.code });
  title.addEventListener("click", () => onOpen?.(attributes));

  const body = create("div", { className: "sheet-card-body" });
  body.append(
    title,
    create("p", { className: "sheet-card-subtitle", textContent: sheet.name !== "—" ? sheet.name : sheet.id }),
    metadataList(sheet, [t.worldRegion, t.localRegion, t.scale, t.surveyYear, t.printYear, t.publicationYear, t.id]),
  );
  const footer = create("div", { className: "sheet-card-footer" });
  footer.append(scaleBadge(attributes), imageButton(sheet, { scale: "s", appearance: "outline-fill" }));
  card.append(media, body, footer);
  return card;
};

/** 縮尺の色見本付きラベル（地図の枠線と同じ色） */
export const scaleBadge = (attributes) => {
  const sheet = describeSheet(attributes);
  const badge = create("span", { className: "scale-badge" });
  badge.style.setProperty("--chip-color", SCALE_COLORS[attributes.scale_group] ?? "#7f7f7f");
  const swatch = create("span", { className: "scale-chip-swatch" });
  swatch.setAttribute("aria-hidden", "true");
  badge.append(swatch, sheet.scale);
  return badge;
};

/**
 * 図郭の詳細（地図ページの右パネル、一覧ページのダイアログで共通）
 * @param {object} attributes
 * @param {{ onZoom?: () => void }} [options] onZoom を渡すと「地図で表示」ボタンを出す
 */
export const sheetDetail = (attributes, { onZoom } = {}) => {
  const sheet = describeSheet(attributes);
  const root = create("div", { className: "sheet-detail" });

  const figure = create("a", { className: "sheet-detail-media", href: sheet.imageUrl, target: "_blank", rel: "noopener" });
  if (!sheet.hasImage) figure.removeAttribute("href");
  figure.append(thumbnail(sheet));

  const heading = create("div", { className: "sheet-detail-heading" });
  heading.append(
    create("h3", { textContent: sheet.code }),
    create("p", { textContent: sheet.name !== "—" ? sheet.name : sheet.id }),
    scaleBadge(attributes),
  );

  const actions = create("div", { className: "sheet-detail-actions" });
  actions.append(imageButton(sheet, { width: "full" }));
  if (onZoom) {
    const zoom = create("calcite-button", { appearance: "outline", iconStart: "zoom-to-object", textContent: t.zoomTo, width: "full" });
    zoom.addEventListener("click", onZoom);
    actions.append(zoom);
  }
  const copy = create("calcite-button", { appearance: "transparent", iconStart: "link", textContent: t.copyLink, width: "full" });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(sheet.imageUrl);
      copy.textContent = t.linkCopied;
      copy.iconStart = "check";
    } catch {
      window.prompt(t.copyLink, sheet.imageUrl);
    }
  });
  actions.append(copy);

  root.append(figure, heading, actions, metadataList(sheet));
  return root;
};
