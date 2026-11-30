import React, { useEffect, useMemo, useRef, useState } from "react";

import "./popup.css";
import {
  ACCEPTED_FONT_INPUT,
  deriveFontDisplayName,
  isAcceptedFontFile,
  probeFontDataUrl,
  readFontFileAsDataUrl
} from "./lib/fonts";
import {
  ACCEPTED_MEDIA_INPUT,
  isAcceptedMediaFile,
  isValidBackdropUrl,
  isVideoUrl,
  readFileAsDataUrl
} from "./lib/media";
import { PRESET_BACKDROPS } from "./lib/presets";
import {
  DEFAULT_FILTER_SETTINGS,
  STARTER_THEME_PROFILES,
  areFilterSettingsDefault,
  doesLookMatchProfile,
  extractLookSettings
} from "./lib/profiles";
import { formatChatLabel, resolveChatKeyFromUrl } from "./lib/routing";
import {
  DEFAULT_CONFIG,
  loadConfig,
  mergeConfigPartial,
  resolveEffectiveVisuals,
  updateConfigPartial,
  watchConfig
} from "./lib/storage";
import { TEXT_COLOR_PRESETS, normalizeHexColor } from "./lib/styles";
import type {
  CanvasConfig,
  CanvasLookSettings,
  ChatContext,
  EffectiveVisuals,
  GetChatContextResponse,
  GetConfigResponse,
  SavedFont,
  ThemeProfile
} from "./lib/types";

type ScopeMode = "chat" | "global";
type PopupTab = "backdrop" | "style" | "themes";

const POPUP_TABS: Array<{ id: PopupTab; label: string }> = [
  { id: "backdrop", label: "Backdrop" },
  { id: "style", label: "Filters & Style" },
  { id: "themes", label: "Themes" }
];

const FILTER_CONTROLS: Array<{
  key: "brightness" | "contrast" | "saturation" | "grayscale";
  label: string;
  min: number;
  max: number;
  testId: string;
  valueTestId: string;
}> = [
  {
    key: "brightness",
    label: "Brightness",
    min: 0,
    max: 200,
    testId: "slider-brightness",
    valueTestId: "brightness-value"
  },
  {
    key: "contrast",
    label: "Contrast",
    min: 0,
    max: 200,
    testId: "slider-contrast",
    valueTestId: "contrast-value"
  },
  {
    key: "saturation",
    label: "Saturation",
    min: 0,
    max: 200,
    testId: "slider-saturation",
    valueTestId: "saturation-value"
  },
  {
    key: "grayscale",
    label: "Grayscale",
    min: 0,
    max: 100,
    testId: "slider-grayscale",
    valueTestId: "grayscale-value"
  }
];

function sendTabMessage<T>(
  tabId: number,
  message: Record<string, unknown>
): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      const err = chrome.runtime.lastError;
      if (err) {
        reject(new Error(err.message));
        return;
      }
      resolve(response as T);
    });
  });
}

function queryActiveTab(): Promise<chrome.tabs.Tab | null> {
  return new Promise((resolve) => {
    if (!chrome.tabs?.query) {
      resolve(null);
      return;
    }
    const checkTabs = (selfTab?: chrome.tabs.Tab) => {
      chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
        const pickTab = (list: chrome.tabs.Tab[] | undefined) => {
          const current = list?.[0] ?? null;
          if (selfTab && current && current.id === selfTab.id) {
            // Opened directly as a tab (e.g., debugging or browser tests): target most recent Claude tab
            chrome.tabs.query({ url: "https://claude.ai/*" }, (claudeTabs) => {
              const sorted = [...(claudeTabs || [])].sort(
                (a, b) =>
                  ((b as chrome.tabs.Tab & { lastAccessed?: number })
                    .lastAccessed ?? 0) -
                  ((a as chrome.tabs.Tab & { lastAccessed?: number })
                    .lastAccessed ?? 0)
              );
              resolve(sorted[0] ?? current);
            });
            return;
          }
          resolve(current);
        };

        if (tabs && tabs.length > 0) {
          pickTab(tabs);
        } else {
          chrome.tabs.query({ active: true, currentWindow: true }, pickTab);
        }
      });
    };

    if (chrome.tabs.getCurrent) {
      chrome.tabs.getCurrent((selfTab) => checkTabs(selfTab));
    } else {
      checkTabs(undefined);
    }
  });
}

function MediaPreview({
  url,
  className
}: {
  url: string;
  className: string;
}) {
  if (isVideoUrl(url)) {
    return (
      <video
        className={className}
        src={url}
        muted
        loop
        autoPlay
        playsInline
      />
    );
  }
  return <img className={className} src={url} alt="" />;
}

function describeProfileLook(
  profile: ThemeProfile,
  savedFonts: SavedFont[]
): string {
  if (profile.subtitle) return profile.subtitle;
  const parts = [
    `${Math.round(profile.mainImageOpacity * 100)}% bg`,
    profile.blurAmount > 0 ? `${profile.blurAmount}px blur` : "sharp",
    profile.sidebarFrosting > 0
      ? `Frosted ${profile.sidebarFrosting}%`
      : "Clean"
  ];
  if (profile.activeFontId) {
    const fontName = savedFonts.find((f) => f.id === profile.activeFontId)?.name;
    if (fontName) parts.push(fontName);
  }
  return parts.join(" • ");
}

export default function IndexPopup() {
  const [activeTab, setActiveTab] = useState<PopupTab>("backdrop");
  const [cfg, setCfg] = useState<CanvasConfig>(DEFAULT_CONFIG);
  const [chatContext, setChatContext] = useState<ChatContext | null>(null);
  const [scope, setScope] = useState<ScopeMode>("global");
  const [customUrl, setCustomUrl] = useState("");
  const [hexDraft, setHexDraft] = useState(DEFAULT_CONFIG.textColor);
  const [profileNameDraft, setProfileNameDraft] = useState("");
  const [statusMsg, setStatusMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [fontStatusMsg, setFontStatusMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [profileStatusMsg, setProfileStatusMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const pendingPartialRef = useRef<Partial<CanvasConfig> | null>(null);
  const isFlushingRef = useRef(false);
  const activeTabIdRef = useRef<number | null>(null);
  const lastFrostingRef = useRef<number>(DEFAULT_CONFIG.sidebarFrosting);
  const cfgRef = useRef<CanvasConfig>(DEFAULT_CONFIG);
  cfgRef.current = cfg;

  useEffect(() => {
    let mounted = true;

    async function init() {
      const initialCfg = await loadConfig();
      if (!mounted) return;
      setCfg(initialCfg);

      const tab = await queryActiveTab();
      if (!mounted) return;

      if (tab?.id != null) {
        activeTabIdRef.current = tab.id;
        try {
          const ctxRes = await sendTabMessage<GetChatContextResponse>(tab.id, {
            type: "GET_CHAT_CONTEXT"
          });
          const cfgRes = await sendTabMessage<GetConfigResponse>(tab.id, {
            type: "GET_CFG"
          });
          if (!mounted) return;

          if (cfgRes?.ok && cfgRes.cfg) {
            setCfg(cfgRes.cfg);
          }
          if (ctxRes?.ok) {
            const ctx: ChatContext = ctxRes.context ?? {
              url: ctxRes.url,
              pathname: ctxRes.pathname,
              chatKey: ctxRes.chatKey,
              title: ctxRes.title,
              routeType: ctxRes.routeType,
              theme: ctxRes.theme
            };
            setChatContext(ctx);
            setScope(ctx.chatKey ? "chat" : "global");
            return;
          }
        } catch {
          // Active tab may not be claude.ai or content script is not injected yet
        }
      }

      const url = tab?.url || "";
      const fallbackRoute = resolveChatKeyFromUrl(url);
      if (fallbackRoute.chatKey) {
        setChatContext({
          url,
          pathname: fallbackRoute.pathname,
          chatKey: fallbackRoute.chatKey,
          title:
            tab?.title?.replace(/\s*[-|–—]\s*Claude\s*$/i, "").trim() || null,
          routeType: fallbackRoute.routeType,
          theme: "dark"
        });
        setScope("chat");
      } else {
        setChatContext(null);
        setScope("global");
      }
    }

    void init();

    const unwatch = watchConfig((nextCfg) => {
      if (mounted && !isFlushingRef.current && !pendingPartialRef.current) {
        setCfg(nextCfg);
      }
    });

    return () => {
      mounted = false;
      unwatch();
    };
  }, []);

  const currentChatKey = chatContext?.chatKey ?? null;
  const effectiveScope: ScopeMode =
    scope === "chat" && currentChatKey ? "chat" : "global";

  const activeVisuals: EffectiveVisuals = useMemo(() => {
    if (effectiveScope === "chat" && currentChatKey) {
      return resolveEffectiveVisuals(cfg, currentChatKey);
    }
    return {
      ...extractLookSettings(cfg),
      hasOverride: Boolean(
        currentChatKey && cfg.chatBackgrounds[currentChatKey]
      ),
      entry: null
    };
  }, [cfg, currentChatKey, effectiveScope]);

  useEffect(() => {
    setHexDraft(activeVisuals.textColor);
  }, [activeVisuals.textColor]);

  if (activeVisuals.sidebarFrosting > 0) {
    lastFrostingRef.current = activeVisuals.sidebarFrosting;
  }

  const isSidebarClean = activeVisuals.sidebarFrosting <= 0;
  const areFiltersDefault = areFilterSettingsDefault(activeVisuals);
  const currentChatHasOverride = Boolean(
    currentChatKey && cfg.chatBackgrounds[currentChatKey]
  );

  async function flushPendingPartials() {
    if (isFlushingRef.current) return;
    isFlushingRef.current = true;

    try {
      while (pendingPartialRef.current) {
        const partial = pendingPartialRef.current;
        pendingPartialRef.current = null;
        const tabId = activeTabIdRef.current;
        let saved: CanvasConfig | null = null;

        if (tabId != null) {
          try {
            const res = await sendTabMessage<GetConfigResponse>(tabId, {
              type: "SET_CFG_PARTIAL",
              payload: partial
            });
            if (res?.ok && res.cfg) {
              saved = res.cfg;
            }
          } catch {
            // Fall through to local storage write if content script isn't reachable
          }
        }

        if (!saved) {
          saved = await updateConfigPartial(partial);
        }

        if (!pendingPartialRef.current) {
          cfgRef.current = saved;
          setCfg(saved);
        }
      }
    } catch {
      // Keep popup responsive even if an individual flush fails
    } finally {
      isFlushingRef.current = false;
      if (pendingPartialRef.current) {
        void flushPendingPartials();
      }
    }
  }

  function commitPartial(partial: Partial<CanvasConfig>) {
    const optimistic = mergeConfigPartial(cfgRef.current, partial);
    cfgRef.current = optimistic;
    setCfg(optimistic);

    pendingPartialRef.current = pendingPartialRef.current
      ? { ...pendingPartialRef.current, ...partial }
      : partial;

    void flushPendingPartials();
  }

  function updateActiveScopeLook(
    lookPatch: Partial<CanvasLookSettings>,
    extraConfigFields?: Partial<CanvasConfig>
  ): void {
    const latest = cfgRef.current;
    if (effectiveScope === "chat" && currentChatKey) {
      const prevEntry = latest.chatBackgrounds[currentChatKey];
      const visuals = resolveEffectiveVisuals(latest, currentChatKey);
      commitPartial({
        ...extraConfigFields,
        chatBackgrounds: {
          ...latest.chatBackgrounds,
          [currentChatKey]: {
            ...(prevEntry ?? {}),
            backgroundImageUrl:
              lookPatch.backgroundImageUrl ??
              prevEntry?.backgroundImageUrl ??
              visuals.backgroundImageUrl,
            title: chatContext?.title ?? prevEntry?.title,
            ...lookPatch,
            updatedAt: Date.now()
          }
        }
      });
    } else {
      commitPartial({
        ...extraConfigFields,
        ...lookPatch
      });
    }
  }

  function applyWallpaperToActiveScope(
    url: string,
    extraSavedUrl?: string
  ): void {
    const latest = cfgRef.current;
    const nextSaved = extraSavedUrl
      ? [
          extraSavedUrl,
          ...latest.savedBackgrounds.filter((item) => item !== extraSavedUrl)
        ]
      : latest.savedBackgrounds;

    updateActiveScopeLook(
      { backgroundImageUrl: url },
      { savedBackgrounds: nextSaved }
    );
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!isAcceptedMediaFile(file)) {
      setStatusMsg({
        text: "Unsupported file. Choose an image, GIF, or MP4/WEBM/OGG/MOV video.",
        isError: true
      });
      return;
    }

    try {
      setStatusMsg({ text: `Importing ${file.name}...` });
      const dataUrl = await readFileAsDataUrl(file);
      applyWallpaperToActiveScope(dataUrl, dataUrl);
      setStatusMsg({ text: `Applied & saved "${file.name}".` });
    } catch (error) {
      setStatusMsg({
        text:
          error instanceof Error
            ? error.message
            : "Could not read selected media file.",
        isError: true
      });
    }
  }

  function handleApplyCustomUrl(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = customUrl.trim();
    if (!isValidBackdropUrl(trimmed)) {
      setStatusMsg({
        text: "Enter a valid http(s)://, data:, chrome-extension://, or moz-extension:// media URL.",
        isError: true
      });
      return;
    }

    applyWallpaperToActiveScope(trimmed, trimmed);
    setCustomUrl("");
    setStatusMsg({ text: "Custom URL applied and saved." });
  }

  function handleDeleteSaved(urlToRemove: string) {
    const nextSaved = cfgRef.current.savedBackgrounds.filter(
      (item) => item !== urlToRemove
    );
    commitPartial({ savedBackgrounds: nextSaved });
    setStatusMsg({ text: "Removed from saved backgrounds." });
  }

  function handleSelectTextColor(nextColor: string) {
    const normalized = normalizeHexColor(nextColor);
    setHexDraft(normalized);
    setStatusMsg((prev) => (prev?.isError ? null : prev));
    updateActiveScopeLook({ textColor: normalized });
  }

  function handleHexInputChange(raw: string) {
    setHexDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setStatusMsg((prev) => (prev?.isError ? null : prev));
      updateActiveScopeLook({ textColor: "" });
      return;
    }
    if (/^#?[0-9a-fA-F]{6}$/.test(trimmed)) {
      const normalized = normalizeHexColor(trimmed);
      if (normalized) {
        setStatusMsg((prev) => (prev?.isError ? null : prev));
        updateActiveScopeLook({ textColor: normalized });
      }
    }
  }

  function commitHexDraft() {
    const trimmed = hexDraft.trim();
    if (!trimmed) {
      handleSelectTextColor("");
      return;
    }
    const normalized = normalizeHexColor(trimmed);
    if (normalized) {
      handleSelectTextColor(normalized);
      return;
    }
    setHexDraft(activeVisuals.textColor);
    setStatusMsg({
      text: "Enter a valid hex color like #ffffff or #7ee8c9.",
      isError: true
    });
  }

  async function handleFontUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!isAcceptedFontFile(file)) {
      setFontStatusMsg({
        text: "Unsupported font. Choose a .woff2, .woff, .ttf, or .otf file.",
        isError: true
      });
      return;
    }

    try {
      setFontStatusMsg({ text: `Loading ${file.name}...` });
      const dataUrl = await readFontFileAsDataUrl(file);
      await probeFontDataUrl(dataUrl);

      const latest = cfgRef.current;
      const existing = latest.savedFonts.find((f) => f.dataUrl === dataUrl);
      if (existing) {
        updateActiveScopeLook({ activeFontId: existing.id });
        setFontStatusMsg({ text: `Applied "${existing.name}".` });
        return;
      }

      const newFont: SavedFont = {
        id: `font-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: deriveFontDisplayName(file.name),
        dataUrl
      };
      updateActiveScopeLook(
        { activeFontId: newFont.id },
        { savedFonts: [newFont, ...latest.savedFonts] }
      );
      setFontStatusMsg({ text: `Applied & saved "${newFont.name}".` });
    } catch (error) {
      setFontStatusMsg({
        text:
          error instanceof Error
            ? error.message
            : "Could not load selected font file.",
        isError: true
      });
    }
  }

  function handleSelectFont(fontId: string) {
    setFontStatusMsg(null);
    updateActiveScopeLook({ activeFontId: fontId });
  }

  function handleDeleteFont(fontId: string) {
    const latest = cfgRef.current;
    const nextFonts = latest.savedFonts.filter((f) => f.id !== fontId);
    const nextActiveId =
      latest.activeFontId === fontId ? "" : latest.activeFontId;
    commitPartial({
      savedFonts: nextFonts,
      activeFontId: nextActiveId
    });
    setFontStatusMsg({ text: "Removed saved font." });
  }

  function handleResetFilters() {
    updateActiveScopeLook({ ...DEFAULT_FILTER_SETTINGS });
  }

  function handleApplyProfile(profile: ThemeProfile) {
    updateActiveScopeLook(extractLookSettings(profile), { enabled: true });
    setProfileStatusMsg({ text: `Applied theme "${profile.name}".` });
  }

  function handleSaveCurrentProfile(e: React.FormEvent) {
    e.preventDefault();
    const latest = cfgRef.current;
    const rawName = profileNameDraft.trim();
    const name = (
      rawName || `Custom Theme ${latest.savedProfiles.length + 1}`
    ).slice(0, 36);

    const newProfile: ThemeProfile = {
      id: `profile-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      ...extractLookSettings(activeVisuals)
    };

    commitPartial({
      savedProfiles: [newProfile, ...latest.savedProfiles]
    });
    setProfileNameDraft("");
    setProfileStatusMsg({ text: `Saved profile "${newProfile.name}".` });
  }

  function handleDeleteProfile(profileId: string) {
    const latest = cfgRef.current;
    commitPartial({
      savedProfiles: latest.savedProfiles.filter((p) => p.id !== profileId)
    });
    setProfileStatusMsg({ text: "Removed saved theme profile." });
  }

  function handleRemoveChatOverride(chatKey: string) {
    const nextChatBackgrounds = { ...cfgRef.current.chatBackgrounds };
    delete nextChatBackgrounds[chatKey];
    commitPartial({ chatBackgrounds: nextChatBackgrounds });
  }

  function handleClearAllChats() {
    commitPartial({ chatBackgrounds: {} });
    setStatusMsg({ text: "Cleared all per-chat overrides." });
  }

  function handleOpenOptions() {
    if (chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
      return;
    }
    window.open(chrome.runtime.getURL("options.html"), "_blank");
  }

  const chatEntries = useMemo(() => {
    return Object.entries(cfg.chatBackgrounds).sort(
      ([, a], [, b]) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
    );
  }, [cfg.chatBackgrounds]);

  return (
    <div className="popup-shell">
      <header className="popup-header">
        <div className="brand-group">
          <div className="brand-dot" aria-hidden="true">
            C
          </div>
          <div className="brand-titles">
            <h1 className="brand-title">Canvas for Claude</h1>
            <span className="brand-subtitle" data-testid="header-status">
              {cfg.enabled
                ? "Active • Alt+Shift+C"
                : "Paused • Alt+Shift+C"}
            </span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="icon-link-btn"
            data-testid="options-link"
            onClick={handleOpenOptions}
            title="Open help & documentation">
            Help
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={cfg.enabled}
            aria-label={
              cfg.enabled
                ? "Disable Canvas for Claude"
                : "Enable Canvas for Claude"
            }
            data-testid="enable-toggle"
            className="switch-btn"
            onClick={() => commitPartial({ enabled: !cfg.enabled })}>
            <span className="switch-thumb" />
          </button>
        </div>
      </header>

      <div className="scope-bar">
        <div className="scope-tabs" role="tablist" aria-label="Wallpaper scope">
          <button
            type="button"
            role="tab"
            aria-selected={effectiveScope === "chat"}
            data-testid="scope-tab-chat"
            className={`scope-tab ${effectiveScope === "chat" ? "active" : ""}`}
            disabled={!currentChatKey}
            onClick={() => setScope("chat")}>
            This Chat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveScope === "global"}
            data-testid="scope-tab-global"
            className={`scope-tab ${effectiveScope === "global" ? "active" : ""}`}
            onClick={() => setScope("global")}>
            Global Default
          </button>
        </div>

        <div className="context-banner" data-testid="context-banner">
          <span className="context-label">
            {currentChatKey ? (
              <>
                Target: <strong>{chatContext?.title || currentChatKey}</strong>
              </>
            ) : (
              "Global Default (open a Claude chat for per-chat)"
            )}
          </span>
          <span
            className={`context-pill ${
              effectiveScope === "chat" && currentChatHasOverride ? "custom" : ""
            }`}>
            {effectiveScope === "chat"
              ? currentChatHasOverride
                ? "Custom Chat"
                : "Using Default"
              : "Global"}
          </span>
        </div>
      </div>

      <nav className="popup-tabs" role="tablist" aria-label="Canvas sections">
        {POPUP_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`tab-${tab.id}`}
              className={`popup-tab-btn ${isActive ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}>
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeTab === "backdrop" && (
        <div className="tab-panel" role="tabpanel">
          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Backdrop Picker</h2>
              <span className="section-hint">
                {effectiveScope === "chat"
                  ? "Applies to this chat"
                  : "Global fallback"}
              </span>
            </div>

            <div className="preset-grid">
              {PRESET_BACKDROPS.map((preset) => {
                const isSelected =
                  activeVisuals.backgroundImageUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`preset-${preset.id}`}
                    className={`preset-card ${isSelected ? "selected" : ""}`}
                    onClick={() => applyWallpaperToActiveScope(preset.url)}>
                    <img
                      className="preset-thumb"
                      src={preset.url}
                      alt={preset.name}
                    />
                    <div className="preset-meta">
                      <span>{preset.name}</span>
                      {preset.kind === "gif" && (
                        <span className="badge-gif">GIF</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="upload-row">
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_MEDIA_INPUT}
                data-testid="upload-media-input"
                style={{ display: "none" }}
                onChange={handleFileUpload}
              />
              <button
                type="button"
                className="btn btn-full"
                data-testid="upload-media-btn"
                title="Upload local image, GIF, or MP4/WEBM/OGG/MOV video"
                onClick={() => fileInputRef.current?.click()}>
                Upload Media (Image, GIF, Video)
              </button>
            </div>

            <form className="url-form" onSubmit={handleApplyCustomUrl}>
              <input
                type="text"
                className="url-input"
                data-testid="custom-url-input"
                placeholder="Custom Web URL (image, GIF, or video)..."
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-primary"
                data-testid="custom-url-apply">
                Apply
              </button>
            </form>

            {statusMsg && (
              <div
                className={`status-msg ${statusMsg.isError ? "error" : ""}`}
                data-testid="status-message">
                {statusMsg.text}
              </div>
            )}

            {cfg.savedBackgrounds.length > 0 && (
              <>
                <div className="section-header" style={{ marginTop: 2 }}>
                  <span className="section-title">Saved Backgrounds</span>
                  <span className="section-hint">
                    {cfg.savedBackgrounds.length} saved
                  </span>
                </div>
                <div className="saved-grid" data-testid="saved-backgrounds-list">
                  {cfg.savedBackgrounds.map((url, idx) => {
                    const isSelected = activeVisuals.backgroundImageUrl === url;
                    return (
                      <div
                        key={url}
                        className={`saved-item ${isSelected ? "selected" : ""}`}
                        data-testid={`saved-item-${idx}`}>
                        <button
                          type="button"
                          className="saved-apply-btn"
                          title="Apply saved background"
                          onClick={() => applyWallpaperToActiveScope(url)}>
                          <MediaPreview url={url} className="saved-media" />
                        </button>
                        <button
                          type="button"
                          className="saved-delete-btn"
                          data-testid={`saved-delete-${idx}`}
                          aria-label="Delete saved background"
                          title="Delete saved background"
                          onClick={() => handleDeleteSaved(url)}>
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Blend &amp; Quick Toggle</h2>
              <span className="section-hint">Real-time</span>
            </div>

            <label className="slider-row">
              <div className="slider-meta">
                <span>Image Opacity</span>
                <span className="slider-value">
                  {activeVisuals.mainImageOpacity.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                className="range-input"
                data-testid="slider-opacity"
                min={0}
                max={1}
                step={0.01}
                value={activeVisuals.mainImageOpacity}
                onChange={(e) =>
                  updateActiveScopeLook({
                    mainImageOpacity: parseFloat(e.target.value)
                  })
                }
              />
            </label>

            <label className="slider-row">
              <div className="slider-meta">
                <span>Image Blur</span>
                <span className="slider-value">
                  {activeVisuals.blurAmount}px
                </span>
              </div>
              <input
                type="range"
                className="range-input"
                data-testid="slider-blur"
                min={0}
                max={100}
                step={1}
                value={activeVisuals.blurAmount}
                onChange={(e) =>
                  updateActiveScopeLook({
                    blurAmount: parseInt(e.target.value, 10)
                  })
                }
              />
            </label>

            <label className="slider-row">
              <div className="slider-meta">
                <span>Gradient Opacity</span>
                <span className="slider-value">
                  {activeVisuals.gradientOpacity.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                className="range-input"
                data-testid="slider-gradient"
                min={0}
                max={1}
                step={0.01}
                value={activeVisuals.gradientOpacity}
                onChange={(e) =>
                  updateActiveScopeLook({
                    gradientOpacity: parseFloat(e.target.value)
                  })
                }
              />
            </label>

            <div className="quick-toggle-setting-row">
              <div className="quick-toggle-copy">
                <span className="quick-toggle-title">
                  On-Page Quick Toggle
                </span>
                <span className="kbd-pill" title="Keyboard shortcut">
                  Alt+Shift+C
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cfg.showQuickToggle}
                aria-label="Show floating quick toggle button on Claude"
                data-testid="quick-toggle-switch"
                className="switch-btn switch-btn-sm"
                onClick={() =>
                  commitPartial({ showQuickToggle: !cfg.showQuickToggle })
                }>
                <span className="switch-thumb" />
              </button>
            </div>
          </section>
        </div>
      )}

      {activeTab === "style" && (
        <div className="tab-panel" role="tabpanel">
          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Wallpaper Filters</h2>
              <button
                type="button"
                data-testid="filters-reset"
                disabled={areFiltersDefault}
                className="sidebar-mode-btn"
                onClick={handleResetFilters}>
                Reset Filters
              </button>
            </div>

            <div className="filter-grid">
              {FILTER_CONTROLS.map((ctrl) => (
                <label key={ctrl.key} className="slider-row">
                  <div className="slider-meta">
                    <span>{ctrl.label}</span>
                    <span
                      className="slider-value"
                      data-testid={ctrl.valueTestId}>
                      {activeVisuals[ctrl.key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    className="range-input"
                    data-testid={ctrl.testId}
                    min={ctrl.min}
                    max={ctrl.max}
                    step={1}
                    value={activeVisuals[ctrl.key]}
                    onChange={(e) =>
                      updateActiveScopeLook({
                        [ctrl.key]: parseInt(e.target.value, 10)
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="panel-section">
            <div className="sidebar-control-group sidebar-group-first">
              <div className="slider-meta">
                <span>Sidebar Style</span>
                <div
                  className="sidebar-mode-pills"
                  role="group"
                  aria-label="Sidebar style">
                  <button
                    type="button"
                    data-testid="sidebar-mode-clean"
                    className={`sidebar-mode-btn ${isSidebarClean ? "active" : ""}`}
                    onClick={() =>
                      updateActiveScopeLook({ sidebarFrosting: 0 })
                    }>
                    Clean
                  </button>
                  <button
                    type="button"
                    data-testid="sidebar-mode-frosted"
                    className={`sidebar-mode-btn ${!isSidebarClean ? "active" : ""}`}
                    onClick={() =>
                      updateActiveScopeLook({
                        sidebarFrosting:
                          lastFrostingRef.current > 0
                            ? lastFrostingRef.current
                            : DEFAULT_CONFIG.sidebarFrosting
                      })
                    }>
                    Frosted
                  </button>
                </div>
              </div>

              <label className="slider-row">
                <div className="slider-meta">
                  <span>Sidebar Frosting</span>
                  <span
                    className="slider-value"
                    data-testid="sidebar-frosting-value">
                    {isSidebarClean
                      ? "Clean (0%)"
                      : `${activeVisuals.sidebarFrosting}%`}
                  </span>
                </div>
                <input
                  type="range"
                  className="range-input"
                  data-testid="slider-sidebar-frosting"
                  min={0}
                  max={100}
                  step={1}
                  value={activeVisuals.sidebarFrosting}
                  onChange={(e) =>
                    updateActiveScopeLook({
                      sidebarFrosting: parseInt(e.target.value, 10)
                    })
                  }
                />
              </label>
            </div>

            <div className="text-color-control-group">
              <div className="slider-meta">
                <span>Text Color</span>
                <div className="text-color-meta-actions">
                  <span className="slider-value" data-testid="text-color-value">
                    {activeVisuals.textColor
                      ? activeVisuals.textColor.toUpperCase()
                      : "Auto"}
                  </span>
                  <button
                    type="button"
                    data-testid="text-color-default"
                    className={`sidebar-mode-btn ${!activeVisuals.textColor ? "active" : ""}`}
                    onClick={() => handleSelectTextColor("")}>
                    Default
                  </button>
                </div>
              </div>

              <div className="text-color-controls-row">
                <label
                  className="color-picker-wrap"
                  title="Pick custom page text color">
                  <input
                    type="color"
                    className="color-picker-input"
                    data-testid="text-color-picker"
                    aria-label="Custom page text color picker"
                    value={activeVisuals.textColor || "#f4f2ed"}
                    onChange={(e) => handleSelectTextColor(e.target.value)}
                  />
                </label>

                <input
                  type="text"
                  className="hex-color-input"
                  data-testid="text-color-hex"
                  aria-label="Custom text color hex code"
                  placeholder="#f4f2ed"
                  maxLength={7}
                  value={hexDraft}
                  onChange={(e) => handleHexInputChange(e.target.value)}
                  onBlur={commitHexDraft}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitHexDraft();
                    }
                  }}
                />

                <div
                  className="color-swatch-row"
                  role="group"
                  aria-label="Quick text color presets">
                  {TEXT_COLOR_PRESETS.map((preset) => {
                    const isSelected = activeVisuals.textColor === preset.hex;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`text-color-swatch-${preset.id}`}
                        className={`color-swatch-btn ${isSelected ? "selected" : ""}`}
                        style={{ backgroundColor: preset.hex }}
                        title={`${preset.label} (${preset.hex})`}
                        aria-label={`${preset.label} (${preset.hex})`}
                        aria-pressed={isSelected}
                        onClick={() => handleSelectTextColor(preset.hex)}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="font-control-group">
              <div className="slider-meta">
                <span>Chat Font</span>
                <div className="text-color-meta-actions">
                  <span className="slider-value" data-testid="font-value">
                    {cfg.savedFonts.find(
                      (f) => f.id === activeVisuals.activeFontId
                    )?.name || "Auto"}
                  </span>
                  <button
                    type="button"
                    data-testid="font-default"
                    className={`sidebar-mode-btn ${!activeVisuals.activeFontId ? "active" : ""}`}
                    onClick={() => handleSelectFont("")}>
                    Default
                  </button>
                </div>
              </div>

              <input
                ref={fontInputRef}
                type="file"
                accept={ACCEPTED_FONT_INPUT}
                data-testid="upload-font-input"
                style={{ display: "none" }}
                onChange={handleFontUpload}
              />
              <button
                type="button"
                className="btn btn-full font-upload-btn"
                data-testid="upload-font-btn"
                onClick={() => fontInputRef.current?.click()}>
                Upload Font (.woff2, .woff, .ttf, .otf)
              </button>

              {fontStatusMsg && (
                <div
                  className={`status-msg ${fontStatusMsg.isError ? "error" : ""}`}
                  data-testid="font-status-message">
                  {fontStatusMsg.text}
                </div>
              )}

              {cfg.savedFonts.length > 0 && (
                <div className="saved-fonts-row" data-testid="saved-fonts-list">
                  {cfg.savedFonts.map((font, idx) => {
                    const isSelected = activeVisuals.activeFontId === font.id;
                    return (
                      <div
                        key={font.id}
                        className={`saved-font-chip ${isSelected ? "selected" : ""}`}
                        data-testid={`saved-font-${idx}`}>
                        <button
                          type="button"
                          className="saved-font-apply"
                          data-testid={`saved-font-apply-${idx}`}
                          title={`Apply ${font.name}`}
                          onClick={() => handleSelectFont(font.id)}>
                          {font.name}
                        </button>
                        <button
                          type="button"
                          className="saved-font-delete"
                          data-testid={`saved-font-delete-${idx}`}
                          aria-label={`Remove ${font.name}`}
                          title={`Remove ${font.name}`}
                          onClick={() => handleDeleteFont(font.id)}>
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {activeTab === "themes" && (
        <div className="tab-panel" role="tabpanel">
          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Starter Themes</h2>
              <span className="section-hint">One-click full look</span>
            </div>

            <div className="starter-profiles-grid">
              {STARTER_THEME_PROFILES.map((profile) => {
                const isSelected = doesLookMatchProfile(activeVisuals, profile);
                return (
                  <button
                    key={profile.id}
                    type="button"
                    data-testid={`profile-${profile.id}`}
                    className={`profile-card ${isSelected ? "selected" : ""}`}
                    onClick={() => handleApplyProfile(profile)}>
                    <div className="profile-preview-wrap">
                      <MediaPreview
                        url={profile.backgroundImageUrl}
                        className="profile-thumb"
                      />
                      <span
                        className="profile-color-dot"
                        style={{
                          backgroundColor: profile.textColor || "#f4f2ed"
                        }}
                        title={
                          profile.textColor
                            ? `Text ${profile.textColor}`
                            : "Auto text color"
                        }
                      />
                    </div>
                    <div className="profile-meta">
                      <span className="profile-name">{profile.name}</span>
                      <span className="profile-sub">
                        {describeProfileLook(profile, cfg.savedFonts)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Custom Theme Profiles</h2>
              <span className="section-hint">
                {cfg.savedProfiles.length} saved
              </span>
            </div>

            <form className="url-form" onSubmit={handleSaveCurrentProfile}>
              <input
                type="text"
                className="url-input"
                data-testid="profile-name-input"
                maxLength={36}
                placeholder="Name current look (e.g. Late Night)..."
                value={profileNameDraft}
                onChange={(e) => setProfileNameDraft(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-primary"
                data-testid="profile-save-btn">
                Save
              </button>
            </form>

            {profileStatusMsg && (
              <div
                className={`status-msg ${profileStatusMsg.isError ? "error" : ""}`}
                data-testid="profile-status-message">
                {profileStatusMsg.text}
              </div>
            )}

            {cfg.savedProfiles.length > 0 ? (
              <div
                className="saved-profiles-list"
                data-testid="saved-profiles-list">
                {cfg.savedProfiles.map((profile, idx) => {
                  const isSelected = doesLookMatchProfile(
                    activeVisuals,
                    profile
                  );
                  return (
                    <div
                      key={profile.id}
                      className={`saved-profile-row ${isSelected ? "selected" : ""}`}
                      data-testid={`saved-profile-${idx}`}>
                      <button
                        type="button"
                        className="saved-profile-apply"
                        data-testid={`saved-profile-apply-${idx}`}
                        onClick={() => handleApplyProfile(profile)}>
                        <MediaPreview
                          url={profile.backgroundImageUrl}
                          className="saved-profile-thumb"
                        />
                        <span
                          className="saved-profile-swatch"
                          style={{
                            backgroundColor: profile.textColor || "#f4f2ed"
                          }}
                        />
                        <div className="saved-profile-info">
                          <span className="profile-name">{profile.name}</span>
                          <span className="profile-sub">
                            {describeProfileLook(profile, cfg.savedFonts)}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="saved-profile-delete"
                        data-testid={`saved-profile-delete-${idx}`}
                        aria-label={`Delete ${profile.name}`}
                        title={`Delete ${profile.name}`}
                        onClick={() => handleDeleteProfile(profile.id)}>
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="empty-profiles-hint">
                Configure any wallpaper, filters, frosting, text color, and
                font, then save it here to switch looks in one click.
              </p>
            )}
          </section>

          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Per-Chat Wallpapers</h2>
              <span className="section-hint">{chatEntries.length} custom</span>
            </div>

            <div className="manager-actions">
              <button
                type="button"
                className="btn"
                style={{ flex: 1 }}
                data-testid="reset-this-chat-btn"
                disabled={!currentChatKey || !currentChatHasOverride}
                onClick={() => {
                  if (currentChatKey) {
                    handleRemoveChatOverride(currentChatKey);
                  }
                }}>
                Reset This Chat to Default
              </button>
              <button
                type="button"
                className="btn btn-danger"
                data-testid="clear-all-chats-btn"
                disabled={chatEntries.length === 0}
                onClick={handleClearAllChats}>
                Clear All
              </button>
            </div>

            {chatEntries.length === 0 ? (
              <p className="empty-note">
                No custom per-chat overrides yet. Select a backdrop in{" "}
                <strong>This Chat</strong> mode to pin one.
              </p>
            ) : (
              <div className="chat-list" data-testid="per-chat-list">
                {chatEntries.map(([key, entry]) => {
                  const isCurrent = key === currentChatKey;
                  return (
                    <div
                      key={key}
                      className={`chat-row ${isCurrent ? "current" : ""}`}
                      data-testid={`chat-override-${key}`}>
                      <MediaPreview
                        url={entry.backgroundImageUrl}
                        className="chat-thumb"
                      />
                      <div className="chat-info">
                        <span className="chat-title">
                          {formatChatLabel(key, entry)}
                        </span>
                        <span className="chat-key">{key}</span>
                      </div>
                      <button
                        type="button"
                        className="chat-remove-btn"
                        data-testid={`remove-chat-${key}`}
                        aria-label={`Remove custom wallpaper for ${formatChatLabel(
                          key,
                          entry
                        )}`}
                        title="Reset chat to Global Default"
                        onClick={() => handleRemoveChatOverride(key)}>
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
