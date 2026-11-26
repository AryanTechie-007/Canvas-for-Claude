import type { PlasmoCSConfig } from "plasmo";

import { isVideoUrl } from "./lib/media";
import { extractChatTitleFromDom, resolveChatKeyFromUrl } from "./lib/routing";
import {
  DEFAULT_CONFIG,
  loadConfig,
  resolveEffectiveVisuals,
  updateConfigPartial,
  watchConfig
} from "./lib/storage";
import {
  BACKDROP_ELEMENT_ID,
  GRADIENT_ELEMENT_ID,
  MEDIA_ELEMENT_ID,
  ROOT_DARK_CLASS,
  ROOT_ENABLED_CLASS,
  ROOT_LIGHT_CLASS,
  STYLE_ELEMENT_ID,
  buildContentCss
} from "./lib/styles";
import type {
  CanvasConfig,
  ChatContext,
  EffectiveVisuals,
  RuntimeMessage
} from "./lib/types";

export const config: PlasmoCSConfig = {
  matches: ["https://claude.ai/*"],
  run_at: "document_idle"
};

const COMPOSER_ATTR = "data-canvas-claude-composer";
const HOOKED_FLAG = "__canvasForClaudeHistoryHooked";

let currentConfig: CanvasConfig = {
  ...DEFAULT_CONFIG,
  savedBackgrounds: [],
  chatBackgrounds: {}
};
let lastKnownHref = typeof location !== "undefined" ? location.href : "";
let isReconciling = false;
let renderScheduled = false;
let titleSyncTimeout: number | undefined;

function detectTheme(): "dark" | "light" {
  const html = document.documentElement;
  const body = document.body;

  const htmlClasses = html?.classList;
  const bodyClasses = body?.classList;
  const attrValues = [
    html?.getAttribute("data-theme"),
    html?.getAttribute("data-mode"),
    html?.getAttribute("data-color-mode"),
    body?.getAttribute("data-theme"),
    body?.getAttribute("data-mode"),
    body?.getAttribute("data-color-mode")
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());

  if (
    htmlClasses?.contains("dark") ||
    bodyClasses?.contains("dark") ||
    attrValues.some((v) => v.includes("dark"))
  ) {
    return "dark";
  }

  if (
    htmlClasses?.contains("light") ||
    bodyClasses?.contains("light") ||
    attrValues.some((v) => v.includes("light"))
  ) {
    return "light";
  }

  try {
    const scheme = getComputedStyle(html).colorScheme;
    if (scheme === "dark") return "dark";
    if (scheme === "light") return "light";
  } catch {
    // Ignore computed style issues
  }

  if (window.matchMedia?.("(prefers-color-scheme: dark)")?.matches) {
    return "dark";
  }
  return "light";
}

function getChatContext(): ChatContext {
  const url = location.href;
  const route = resolveChatKeyFromUrl(url);
  const title = extractChatTitleFromDom(document, route.chatKey);
  const theme = detectTheme();

  return {
    url,
    pathname: route.pathname,
    chatKey: route.chatKey,
    title,
    routeType: route.routeType,
    theme
  };
}

function ensureStyleElement(): void {
  const existing = document.getElementById(STYLE_ELEMENT_ID);
  const targetParent = document.head || document.documentElement;
  if (!targetParent) return;

  if (existing instanceof HTMLStyleElement) {
    if (!existing.isConnected) {
      targetParent.appendChild(existing);
    }
    return;
  }

  const styleEl = document.createElement("style");
  styleEl.id = STYLE_ELEMENT_ID;
  styleEl.textContent = buildContentCss();
  targetParent.appendChild(styleEl);
}

function removeStyleElement(): void {
  document.getElementById(STYLE_ELEMENT_ID)?.remove();
}

function ensureRootClasses(theme: "dark" | "light"): void {
  const html = document.documentElement;
  if (!html) return;
  if (!html.classList.contains(ROOT_ENABLED_CLASS)) {
    html.classList.add(ROOT_ENABLED_CLASS);
  }
  const wantDark = theme === "dark";
  if (html.classList.contains(ROOT_DARK_CLASS) !== wantDark) {
    html.classList.toggle(ROOT_DARK_CLASS, wantDark);
  }
  if (html.classList.contains(ROOT_LIGHT_CLASS) !== !wantDark) {
    html.classList.toggle(ROOT_LIGHT_CLASS, !wantDark);
  }
}

function removeRootClasses(): void {
  const html = document.documentElement;
  if (!html) return;
  html.classList.remove(ROOT_ENABLED_CLASS, ROOT_DARK_CLASS, ROOT_LIGHT_CLASS);
}

function tagComposerSurface(): void {
  const inputs = document.querySelectorAll(
    '[data-testid="chat-input"], form [contenteditable="true"], form textarea'
  );
  inputs.forEach((input) => {
    const shell =
      input.closest('[data-testid="chat-input-container"]') ||
      input.closest('[data-testid="composer"]') ||
      input.closest("fieldset") ||
      input.closest("form > div") ||
      input.parentElement;
    if (shell instanceof HTMLElement && !shell.hasAttribute(COMPOSER_ATTR)) {
      shell.setAttribute(COMPOSER_ATTR, "true");
    }
  });
}

function clearComposerSurfaceTags(): void {
  document.querySelectorAll(`[${COMPOSER_ATTR}]`).forEach((el) => {
    el.removeAttribute(COMPOSER_ATTR);
  });
}

function ensureBackdropElement(): HTMLDivElement | null {
  const host = document.body || document.documentElement;
  if (!host) return null;

  const existing = document.getElementById(BACKDROP_ELEMENT_ID);
  let backdrop: HTMLDivElement;
  if (existing instanceof HTMLDivElement) {
    backdrop = existing;
  } else {
    existing?.remove();
    backdrop = document.createElement("div");
    backdrop.id = BACKDROP_ELEMENT_ID;
    backdrop.setAttribute("aria-hidden", "true");
  }

  backdrop.style.position = "fixed";
  backdrop.style.inset = "0";
  backdrop.style.width = "100vw";
  backdrop.style.height = "100vh";
  backdrop.style.zIndex = "0";
  backdrop.style.pointerEvents = "none";
  backdrop.style.overflow = "hidden";

  if (backdrop.parentElement !== host) {
    host.insertBefore(backdrop, host.firstChild);
  }

  return backdrop;
}

function applyVisualsToBackdrop(
  backdrop: HTMLDivElement,
  visuals: EffectiveVisuals
): void {
  const wantVideo = isVideoUrl(visuals.backgroundImageUrl);
  const existingMedia = document.getElementById(MEDIA_ELEMENT_ID);

  let mediaEl: HTMLImageElement | HTMLVideoElement;
  const tagMatches =
    (wantVideo && existingMedia instanceof HTMLVideoElement) ||
    (!wantVideo && existingMedia instanceof HTMLImageElement);

  if (tagMatches && existingMedia) {
    mediaEl = existingMedia;
  } else {
    existingMedia?.remove();
    if (wantVideo) {
      const video = document.createElement("video");
      video.id = MEDIA_ELEMENT_ID;
      video.autoplay = true;
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute("autoplay", "");
      video.setAttribute("loop", "");
      video.setAttribute("muted", "");
      video.setAttribute("playsinline", "");
      mediaEl = video;
    } else {
      const img = document.createElement("img");
      img.id = MEDIA_ELEMENT_ID;
      img.alt = "";
      img.decoding = "async";
      mediaEl = img;
    }
    backdrop.insertBefore(mediaEl, backdrop.firstChild);
  }

  if (mediaEl.getAttribute("src") !== visuals.backgroundImageUrl) {
    mediaEl.setAttribute("src", visuals.backgroundImageUrl);
    if (mediaEl instanceof HTMLVideoElement) {
      mediaEl.muted = true;
      void mediaEl.play().catch(() => {
        // Ignore autoplay rejection in restricted frames
      });
    }
  }

  mediaEl.style.opacity = String(visuals.mainImageOpacity);
  mediaEl.style.filter =
    visuals.blurAmount > 0 ? `blur(${visuals.blurAmount}px)` : "none";
  mediaEl.style.pointerEvents = "none";

  let gradientEl = document.getElementById(GRADIENT_ELEMENT_ID);
  if (!(gradientEl instanceof HTMLDivElement)) {
    gradientEl?.remove();
    gradientEl = document.createElement("div");
    gradientEl.id = GRADIENT_ELEMENT_ID;
    backdrop.appendChild(gradientEl);
  } else if (gradientEl.parentElement !== backdrop) {
    backdrop.appendChild(gradientEl);
  }

  gradientEl.style.opacity = String(visuals.gradientOpacity);
  gradientEl.style.pointerEvents = "none";
}

function maybeSyncChatTitle(chatKey: string | null, title: string | null): void {
  if (!chatKey || !title) return;
  const existing = currentConfig.chatBackgrounds[chatKey];
  if (!existing || existing.title === title) return;

  if (titleSyncTimeout !== undefined) {
    window.clearTimeout(titleSyncTimeout);
  }
  titleSyncTimeout = window.setTimeout(() => {
    const latestEntry = currentConfig.chatBackgrounds[chatKey];
    if (!latestEntry || latestEntry.title === title) return;
    void updateConfigPartial({
      chatBackgrounds: {
        ...currentConfig.chatBackgrounds,
        [chatKey]: {
          ...latestEntry,
          title
        }
      }
    }).then((saved) => {
      currentConfig = saved;
    });
  }, 250);
}

function reconcileDom(): void {
  if (isReconciling) return;
  isReconciling = true;

  try {
    lastKnownHref = location.href;

    if (!currentConfig.enabled) {
      removeRootClasses();
      document.getElementById(BACKDROP_ELEMENT_ID)?.remove();
      removeStyleElement();
      clearComposerSurfaceTags();
      return;
    }

    const ctx = getChatContext();
    const visuals = resolveEffectiveVisuals(currentConfig, ctx.chatKey);

    ensureStyleElement();
    ensureRootClasses(ctx.theme);

    const backdrop = ensureBackdropElement();
    if (backdrop) {
      applyVisualsToBackdrop(backdrop, visuals);
    }

    tagComposerSurface();
    maybeSyncChatTitle(ctx.chatKey, ctx.title);
  } finally {
    isReconciling = false;
  }
}

function scheduleReconcile(): void {
  if (renderScheduled) return;
  renderScheduled = true;
  queueMicrotask(() => {
    renderScheduled = false;
    reconcileDom();
  });
}

function handleLocationChange(): void {
  if (location.href !== lastKnownHref) {
    lastKnownHref = location.href;
  }
  reconcileDom();
}

function installNavigationHooks(): void {
  const win = window as unknown as Record<string, unknown>;
  if (!win[HOOKED_FLAG]) {
    win[HOOKED_FLAG] = true;

    const origPushState = history.pushState.bind(history);
    history.pushState = function (
      data: unknown,
      unused: string,
      url?: string | URL | null
    ) {
      const result = origPushState(data, unused, url);
      handleLocationChange();
      return result;
    };

    const origReplaceState = history.replaceState.bind(history);
    history.replaceState = function (
      data: unknown,
      unused: string,
      url?: string | URL | null
    ) {
      const result = origReplaceState(data, unused, url);
      handleLocationChange();
      return result;
    };
  }

  window.addEventListener("popstate", handleLocationChange);
  window.addEventListener("hashchange", handleLocationChange);

  const navApi = (
    window as unknown as {
      navigation?: {
        addEventListener?: (type: string, listener: () => void) => void;
      };
    }
  ).navigation;
  navApi?.addEventListener?.("navigatesuccess", handleLocationChange);

  // Lightweight fallback check for main-world SPA pushState calls in MV3 isolated worlds
  window.setInterval(() => {
    if (location.href !== lastKnownHref) {
      handleLocationChange();
    }
  }, 300);
}

function isManagedMutationOnly(mutations: MutationRecord[]): boolean {
  for (const mutation of mutations) {
    const target = mutation.target;
    if (target instanceof Element) {
      if (
        target.id === BACKDROP_ELEMENT_ID ||
        target.id === MEDIA_ELEMENT_ID ||
        target.id === GRADIENT_ELEMENT_ID ||
        target.id === STYLE_ELEMENT_ID
      ) {
        continue;
      }
    }
    return false;
  }
  return true;
}

function installMutationObserver(): void {
  const root = document.documentElement;
  if (!root) return;

  const observer = new MutationObserver((mutations) => {
    if (isReconciling) return;
    if (location.href !== lastKnownHref) {
      handleLocationChange();
      return;
    }

    if (!currentConfig.enabled) return;

    const backdropMissing = !document.getElementById(BACKDROP_ELEMENT_ID);
    const mediaMissing = !document.getElementById(MEDIA_ELEMENT_ID);
    const gradientMissing = !document.getElementById(GRADIENT_ELEMENT_ID);
    const styleMissing = !document.getElementById(STYLE_ELEMENT_ID);
    const classMissing = !document.documentElement.classList.contains(
      ROOT_ENABLED_CLASS
    );

    if (
      backdropMissing ||
      mediaMissing ||
      gradientMissing ||
      styleMissing ||
      classMissing
    ) {
      reconcileDom();
      return;
    }

    if (!isManagedMutationOnly(mutations)) {
      scheduleReconcile();
    }
  });

  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "data-theme", "data-mode", "data-color-mode"]
  });
}

function installMessageListener(): void {
  globalThis.chrome?.runtime?.onMessage?.addListener(
    (message: RuntimeMessage, _sender, sendResponse) => {
      if (!message || typeof message.type !== "string") {
        return false;
      }

      if (message.type === "GET_CHAT_CONTEXT") {
        const ctx = getChatContext();
        sendResponse({
          ok: true,
          ...ctx,
          context: ctx
        });
        return false;
      }

      if (message.type === "GET_CFG") {
        void loadConfig()
          .then((cfg) => {
            currentConfig = cfg;
            reconcileDom();
            sendResponse({ ok: true, cfg });
          })
          .catch((error) => {
            sendResponse({
              ok: false,
              error: error instanceof Error ? error.message : String(error)
            });
          });
        return true;
      }

      if (message.type === "SET_CFG_PARTIAL") {
        const partial = message.payload ?? message.partial ?? message.cfg ?? {};
        void updateConfigPartial(partial)
          .then((saved) => {
            currentConfig = saved;
            reconcileDom();
            sendResponse({ ok: true, cfg: saved });
          })
          .catch((error) => {
            sendResponse({
              ok: false,
              error: error instanceof Error ? error.message : String(error)
            });
          });
        return true;
      }

      return false;
    }
  );
}

async function bootstrap(): Promise<void> {
  installNavigationHooks();
  installMessageListener();

  currentConfig = await loadConfig();
  reconcileDom();

  installMutationObserver();

  watchConfig((nextCfg) => {
    currentConfig = nextCfg;
    reconcileDom();
  });
}

void bootstrap();
