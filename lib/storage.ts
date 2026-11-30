import { sanitizeSavedFonts } from "./fonts";
import { clampNumber, isValidBackdropUrl } from "./media";
import {
  DEFAULT_LOOK_SETTINGS,
  sanitizeLookSettings,
  sanitizeSavedProfiles
} from "./profiles";
import {
  CONFIG_STORAGE_KEY,
  parseRawConfigObject,
  readRawConfig,
  watchRawConfig,
  writeRawConfig
} from "./raw-storage";
import { normalizeHexColor } from "./styles";
import type {
  CanvasConfig,
  ChatBackgroundEntry,
  EffectiveVisuals,
  SavedFont
} from "./types";

export { CONFIG_STORAGE_KEY };

export const DEFAULT_CONFIG: CanvasConfig = {
  enabled: true,
  showQuickToggle: true,
  ...DEFAULT_LOOK_SETTINGS,
  savedFonts: [],
  savedBackgrounds: [],
  savedProfiles: [],
  chatBackgrounds: {}
};

function sanitizeChatEntry(
  rawEntry: unknown,
  fallbackUrl: string,
  savedFonts: SavedFont[]
): ChatBackgroundEntry | null {
  if (!rawEntry || typeof rawEntry !== "object") return null;
  const obj = rawEntry as Record<string, unknown>;
  const backgroundImageUrl =
    typeof obj.backgroundImageUrl === "string" &&
    isValidBackdropUrl(obj.backgroundImageUrl)
      ? obj.backgroundImageUrl.trim()
      : fallbackUrl;

  const entry: ChatBackgroundEntry = { backgroundImageUrl };
  if (typeof obj.title === "string" && obj.title.trim()) {
    entry.title = obj.title.trim();
  }
  if (typeof obj.mainImageOpacity === "number") {
    entry.mainImageOpacity = clampNumber(
      obj.mainImageOpacity,
      0,
      1,
      DEFAULT_CONFIG.mainImageOpacity
    );
  }
  if (typeof obj.blurAmount === "number") {
    entry.blurAmount = clampNumber(
      obj.blurAmount,
      0,
      100,
      DEFAULT_CONFIG.blurAmount
    );
  }
  if (typeof obj.brightness === "number") {
    entry.brightness = clampNumber(
      obj.brightness,
      0,
      200,
      DEFAULT_CONFIG.brightness
    );
  }
  if (typeof obj.contrast === "number") {
    entry.contrast = clampNumber(
      obj.contrast,
      0,
      200,
      DEFAULT_CONFIG.contrast
    );
  }
  if (typeof obj.saturation === "number") {
    entry.saturation = clampNumber(
      obj.saturation,
      0,
      200,
      DEFAULT_CONFIG.saturation
    );
  }
  if (typeof obj.grayscale === "number") {
    entry.grayscale = clampNumber(
      obj.grayscale,
      0,
      100,
      DEFAULT_CONFIG.grayscale
    );
  }
  if (typeof obj.gradientOpacity === "number") {
    entry.gradientOpacity = clampNumber(
      obj.gradientOpacity,
      0,
      1,
      DEFAULT_CONFIG.gradientOpacity
    );
  }
  if (typeof obj.sidebarFrosting === "number") {
    entry.sidebarFrosting = clampNumber(
      obj.sidebarFrosting,
      0,
      100,
      DEFAULT_CONFIG.sidebarFrosting
    );
  }
  if (typeof obj.textColor === "string") {
    entry.textColor = normalizeHexColor(obj.textColor);
  }
  if (typeof obj.activeFontId === "string") {
    const rawFontId = obj.activeFontId.trim();
    entry.activeFontId =
      rawFontId && savedFonts.some((font) => font.id === rawFontId)
        ? rawFontId
        : "";
  }
  if (typeof obj.updatedAt === "number" && Number.isFinite(obj.updatedAt)) {
    entry.updatedAt = obj.updatedAt;
  }
  return entry;
}

export function normalizeConfig(raw: unknown): CanvasConfig {
  const obj = parseRawConfigObject(raw);
  if (!obj) {
    return {
      ...DEFAULT_CONFIG,
      savedFonts: [],
      savedBackgrounds: [...DEFAULT_CONFIG.savedBackgrounds],
      savedProfiles: [],
      chatBackgrounds: {}
    };
  }

  const savedSet = new Set<string>();
  if (Array.isArray(obj.savedBackgrounds)) {
    for (const item of obj.savedBackgrounds) {
      if (typeof item === "string" && isValidBackdropUrl(item)) {
        savedSet.add(item.trim());
      }
    }
  }

  const savedFonts = sanitizeSavedFonts(obj.savedFonts);
  const savedProfiles = sanitizeSavedProfiles(obj.savedProfiles, savedFonts);
  const look = sanitizeLookSettings(obj, savedFonts, DEFAULT_LOOK_SETTINGS);

  const chatBackgrounds: Record<string, ChatBackgroundEntry> = {};
  if (obj.chatBackgrounds && typeof obj.chatBackgrounds === "object") {
    for (const [key, entryRaw] of Object.entries(
      obj.chatBackgrounds as Record<string, unknown>
    )) {
      if (!key) continue;
      const cleanEntry = sanitizeChatEntry(
        entryRaw,
        look.backgroundImageUrl,
        savedFonts
      );
      if (cleanEntry) {
        chatBackgrounds[key] = cleanEntry;
      }
    }
  }

  return {
    enabled:
      typeof obj.enabled === "boolean" ? obj.enabled : DEFAULT_CONFIG.enabled,
    showQuickToggle:
      typeof obj.showQuickToggle === "boolean"
        ? obj.showQuickToggle
        : DEFAULT_CONFIG.showQuickToggle,
    ...look,
    savedFonts,
    savedBackgrounds: Array.from(savedSet),
    savedProfiles,
    chatBackgrounds
  };
}

export async function loadConfig(): Promise<CanvasConfig> {
  const raw = await readRawConfig();
  return normalizeConfig(raw);
}

export async function saveConfig(next: CanvasConfig): Promise<CanvasConfig> {
  const normalized = normalizeConfig(next);
  await writeRawConfig(normalized);
  return normalized;
}

export function mergeConfigPartial(
  current: CanvasConfig,
  partial: Partial<CanvasConfig>
): CanvasConfig {
  return normalizeConfig({
    ...current,
    ...partial,
    savedFonts:
      partial.savedFonts !== undefined
        ? partial.savedFonts
        : current.savedFonts,
    savedBackgrounds:
      partial.savedBackgrounds !== undefined
        ? partial.savedBackgrounds
        : current.savedBackgrounds,
    savedProfiles:
      partial.savedProfiles !== undefined
        ? partial.savedProfiles
        : current.savedProfiles,
    chatBackgrounds:
      partial.chatBackgrounds !== undefined
        ? partial.chatBackgrounds
        : current.chatBackgrounds
  });
}

export async function updateConfigPartial(
  partial: Partial<CanvasConfig>
): Promise<CanvasConfig> {
  const current = await loadConfig();
  const merged = mergeConfigPartial(current, partial);
  return saveConfig(merged);
}

export function resolveEffectiveVisuals(
  cfg: CanvasConfig,
  chatKey: string | null
): EffectiveVisuals {
  const entry = chatKey ? cfg.chatBackgrounds[chatKey] ?? null : null;
  if (!entry) {
    return {
      backgroundImageUrl: cfg.backgroundImageUrl,
      mainImageOpacity: cfg.mainImageOpacity,
      blurAmount: cfg.blurAmount,
      brightness: cfg.brightness,
      contrast: cfg.contrast,
      saturation: cfg.saturation,
      grayscale: cfg.grayscale,
      gradientOpacity: cfg.gradientOpacity,
      sidebarFrosting: cfg.sidebarFrosting,
      textColor: cfg.textColor,
      activeFontId: cfg.activeFontId,
      hasOverride: false,
      entry: null
    };
  }

  const activeFontId =
    typeof entry.activeFontId === "string"
      ? entry.activeFontId &&
        cfg.savedFonts.some((font) => font.id === entry.activeFontId)
        ? entry.activeFontId
        : ""
      : cfg.activeFontId;

  return {
    backgroundImageUrl: entry.backgroundImageUrl || cfg.backgroundImageUrl,
    mainImageOpacity:
      typeof entry.mainImageOpacity === "number"
        ? clampNumber(entry.mainImageOpacity, 0, 1, cfg.mainImageOpacity)
        : cfg.mainImageOpacity,
    blurAmount:
      typeof entry.blurAmount === "number"
        ? clampNumber(entry.blurAmount, 0, 100, cfg.blurAmount)
        : cfg.blurAmount,
    brightness:
      typeof entry.brightness === "number"
        ? clampNumber(entry.brightness, 0, 200, cfg.brightness)
        : cfg.brightness,
    contrast:
      typeof entry.contrast === "number"
        ? clampNumber(entry.contrast, 0, 200, cfg.contrast)
        : cfg.contrast,
    saturation:
      typeof entry.saturation === "number"
        ? clampNumber(entry.saturation, 0, 200, cfg.saturation)
        : cfg.saturation,
    grayscale:
      typeof entry.grayscale === "number"
        ? clampNumber(entry.grayscale, 0, 100, cfg.grayscale)
        : cfg.grayscale,
    gradientOpacity:
      typeof entry.gradientOpacity === "number"
        ? clampNumber(entry.gradientOpacity, 0, 1, cfg.gradientOpacity)
        : cfg.gradientOpacity,
    sidebarFrosting:
      typeof entry.sidebarFrosting === "number"
        ? clampNumber(entry.sidebarFrosting, 0, 100, cfg.sidebarFrosting)
        : cfg.sidebarFrosting,
    textColor:
      typeof entry.textColor === "string"
        ? normalizeHexColor(entry.textColor)
        : cfg.textColor,
    activeFontId,
    hasOverride: true,
    entry
  };
}

export function watchConfig(onChange: (cfg: CanvasConfig) => void): () => void {
  return watchRawConfig((raw) => {
    onChange(normalizeConfig(raw));
  });
}
