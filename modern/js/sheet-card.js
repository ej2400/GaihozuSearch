// 図郭 1 件の表示部品（地図のポップアップ・一覧のカードで共通）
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

/** 一覧ページのカード */
export const listCard = (attributes) => {
  const sheet = describeSheet(attributes);
  const card = create("article", { className: "sheet-card" });

  const media = create("a", { href: sheet.imageUrl, target: "_blank", rel: "noopener", className: "sheet-card-media" });
  media.append(thumbnail(sheet));
  if (!sheet.hasImage) media.removeAttribute("href");

  const body = create("div", { className: "sheet-card-body" });
  body.append(
    create("h3", { className: "sheet-card-title", textContent: sheet.code }),
    create("p", { className: "sheet-card-subtitle", textContent: sheet.name !== "—" ? sheet.name : sheet.id }),
    metadataList(sheet, [t.worldRegion, t.localRegion, t.scale, t.surveyYear, t.printYear, t.publicationYear, t.id]),
  );
  const footer = create("div", { className: "sheet-card-footer" });
  footer.append(imageButton(sheet, { scale: "s", appearance: "outline-fill" }));
  card.append(media, body, footer);
  return card;
};
