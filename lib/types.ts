export interface SavedFont {
  id: string;
  name: string;
  dataUrl: string;
}

export interface CanvasLookSettings {
  backgroundImageUrl: string;
  mainImageOpacity: number;
  blurAmount: number;
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  gradientOpacity: number;
  sidebarFrosting: number;
  textColor: string;
  activeFontId: string;
}

export interface ThemeProfile extends CanvasLookSettings {
  id: string;
  name: string;
  builtin?: boolean;
  subtitle?: string;
}

export interface ChatBackgroundEntry extends Partial<CanvasLookSettings> {
  backgroundImageUrl: string;
  title?: string;
  updatedAt?: number;
}

export interface CanvasConfig extends CanvasLookSettings {
  enabled: boolean;
  showQuickToggle: boolean;
  savedFonts: SavedFont[];
  savedBackgrounds: string[];
  savedProfiles: ThemeProfile[];
  chatBackgrounds: Record<string, ChatBackgroundEntry>;
}

export type RouteType = "chat" | "project" | "share" | "default";

export interface ChatContext {
  url: string;
  pathname: string;
  chatKey: string | null;
  title: string | null;
  routeType: RouteType;
  theme: "dark" | "light";
}

export interface EffectiveVisuals extends CanvasLookSettings {
  hasOverride: boolean;
  entry: ChatBackgroundEntry | null;
}

export type RuntimeMessage =
  | { type: "GET_CHAT_CONTEXT" }
  | { type: "GET_CFG" }
  | {
      type: "SET_CFG_PARTIAL";
      payload?: Partial<CanvasConfig>;
      partial?: Partial<CanvasConfig>;
      patch?: Partial<CanvasConfig>;
      cfg?: Partial<CanvasConfig>;
    }
  | { type: "TOGGLE_CANVAS_SHORTCUT" }
  | { type: "CANVAS_TOGGLE_FEEDBACK"; enabled: boolean; source?: string };

export interface GetChatContextResponse extends ChatContext {
  ok: true;
  context: ChatContext;
}

export interface GetConfigResponse {
  ok: true;
  cfg: CanvasConfig;
}
