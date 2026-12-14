// 両ページ共通：ヘッダーの文言・言語切り替え・ページ間リンク・パネルの開閉
import { CONFIG } from "./config.js";
import { LANG, applyStaticText, pageUrl, t, urlForLang } from "./i18n.js";

/**
 * Hub などのページに iframe で埋め込まれているか。URL の embed=1 / embed=0 で明示もできる。
 */
export const isEmbedded = (() => {
  const param = new URLSearchParams(location.search).get("embed");
  if (param === "1") return true;
  if (param === "0") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true; // 別ドメインの親ページは参照できない＝埋め込まれている
  }
})();

export const isPhone = () => window.matchMedia(`(max-width: ${CONFIG.phoneMaxWidth}px)`).matches;

/**
 * @param {"map" | "list"} page
 * @param {{ start?: HTMLElement, end?: HTMLElement }} panels  開閉する calcite-shell-panel
 */
export const setupShell = (page, panels = {}) => {
  applyStaticText();
  document.documentElement.classList.toggle("is-embedded", isEmbedded);
  // 埋め込み時はパネル開閉ボタンだけの細いバーにする
  if (isEmbedded) document.querySelector("calcite-navigation")?.setAttribute("scale", "s");
  document.title = `${page === "map" ? t.mapTitle : t.listTitle} | ${t.appTitle}`;

  const logo = document.getElementById("appLogo");
  const pageTitle = page === "map" ? t.mapTitle : t.listTitle;
  const setLogo = (phone) => {
    // スマートフォンではページ名だけにしてヘッダーの幅を空ける
    logo.heading = phone ? pageTitle : t.appTitle;
    logo.description = phone ? "" : pageTitle;
  };

  // 言語の切り替え（今の条件は URL に残っていないので、ページを開き直す）
  // ボタンの文字は span に入れ、スマートフォンでは CSS で隠してアイコンだけにする
  const setButtonText = (button, text) => {
    const span = Object.assign(document.createElement("span"), { className: "header-button-text", textContent: text });
    button.replaceChildren(span);
    button.label = text;
    button.title = text;
  };

  const langButton = document.getElementById("langButton");
  setButtonText(langButton, t.switchLanguage);
  langButton.href = urlForLang(LANG === "ja" ? "en" : "ja");
  langButton.lang = LANG === "ja" ? "en" : "ja";

  // もう一方のページへ
  const otherPage = document.getElementById("otherPage");
  setButtonText(otherPage, page === "map" ? t.openList : t.openMap);
  otherPage.href = pageUrl(page === "map" ? "list.html" : "map.html");

  // パネルの開閉（スマートフォンでは同時に 1 つだけ開く）
  const shell = document.querySelector("calcite-shell");
  const toggles = [];
  const bindToggle = (actionId, panel) => {
    const action = document.getElementById(actionId);
    if (!action || !panel) return;
    const sync = () => (action.active = !panel.collapsed);
    action.addEventListener("click", () => {
      const willOpen = panel.collapsed;
      if (willOpen && isPhone()) for (const other of Object.values(panels)) if (other !== panel) other.collapsed = true;
      panel.collapsed = !willOpen;
      toggles.forEach((fn) => fn());
    });
    toggles.push(sync);
  };
  bindToggle("filtersToggle", panels.start);
  bindToggle("resultsToggle", panels.end);

  const applyLayout = () => {
    const phone = isPhone();
    for (const panel of Object.values(panels)) {
      if (!panel) continue;
      panel.displayMode = phone ? "float-content" : "dock";
      panel.collapsed = phone; // スマートフォンでは閉じた状態で始める
    }
    shell.classList.toggle("is-phone", phone);
    setLogo(phone);
    toggles.forEach((fn) => fn());
  };
  window.matchMedia(`(max-width: ${CONFIG.phoneMaxWidth}px)`).addEventListener("change", applyLayout);
  applyLayout();

  /** スマートフォンで結果を選んだあとなどにパネルを閉じる */
  return {
    closePanelsOnPhone: () => {
      if (!isPhone()) return;
      for (const panel of Object.values(panels)) if (panel) panel.collapsed = true;
      toggles.forEach((fn) => fn());
    },
  };
};

/** 画面下部の通知 */
export const toast = (message, kind = "success") => {
  const alert = document.getElementById("toast");
  document.getElementById("toastMessage").textContent = message;
  alert.kind = kind;
  alert.icon = kind === "danger" ? "exclamation-mark-triangle" : "check-circle";
  alert.open = true;
};
