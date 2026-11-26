export const ROOT_ENABLED_CLASS = "canvas-for-claude-enabled";
export const ROOT_DARK_CLASS = "canvas-for-claude-dark";
export const ROOT_LIGHT_CLASS = "canvas-for-claude-light";

export const STYLE_ELEMENT_ID = "canvas-for-claude-styles";
export const BACKDROP_ELEMENT_ID = "canvas-for-claude-backdrop";
export const MEDIA_ELEMENT_ID = "canvas-for-claude-media";
export const GRADIENT_ELEMENT_ID = "canvas-for-claude-gradient";

export function buildContentCss(): string {
  return `
/* Canvas for Claude - Workspace Transparency & Theme Harmony */
html.${ROOT_ENABLED_CLASS} {
  --main-surface-primary: transparent !important;
  --sidebar-surface-primary: transparent !important;
  --canvas-bg-transparent: transparent;
}

html.${ROOT_ENABLED_CLASS},
html.${ROOT_ENABLED_CLASS} body {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

#${BACKDROP_ELEMENT_ID} {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  z-index: 0 !important;
  pointer-events: none !important;
  overflow: hidden !important;
  contain: layout style paint;
}

#${MEDIA_ELEMENT_ID} {
  position: absolute !important;
  inset: -24px !important;
  width: calc(100% + 48px) !important;
  height: calc(100% + 48px) !important;
  max-width: none !important;
  max-height: none !important;
  object-fit: cover !important;
  pointer-events: none !important;
  user-select: none !important;
  will-change: opacity, filter;
  transition: opacity 140ms ease, filter 140ms ease;
}

#${GRADIENT_ELEMENT_ID} {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  pointer-events: none !important;
  transition: opacity 140ms ease, background 200ms ease;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} #${GRADIENT_ELEMENT_ID} {
  background: radial-gradient(
    ellipse at 50% 20%,
    rgba(18, 16, 26, 0.34) 0%,
    rgba(12, 11, 18, 0.72) 60%,
    rgba(9, 8, 14, 0.88) 100%
  ) !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_LIGHT_CLASS} #${GRADIENT_ELEMENT_ID} {
  background: radial-gradient(
    ellipse at 50% 20%,
    rgba(253, 251, 247, 0.38) 0%,
    rgba(246, 243, 237, 0.74) 60%,
    rgba(238, 233, 224, 0.88) 100%
  ) !important;
}

/* Keep Claude React tree above z-index: 0 backdrop without trapping Radix portals */
html.${ROOT_ENABLED_CLASS} body > div:not(#${BACKDROP_ELEMENT_ID}):not([data-radix-portal]):not([role="dialog"]),
html.${ROOT_ENABLED_CLASS} body > main,
html.${ROOT_ENABLED_CLASS} body > section {
  position: relative;
  z-index: 1;
}

/* Transparent structural layout surfaces */
html.${ROOT_ENABLED_CLASS} #__next,
html.${ROOT_ENABLED_CLASS} #root,
html.${ROOT_ENABLED_CLASS} main,
html.${ROOT_ENABLED_CLASS} header,
html.${ROOT_ENABLED_CLASS} footer,
html.${ROOT_ENABLED_CLASS} nav,
html.${ROOT_ENABLED_CLASS} aside,
html.${ROOT_ENABLED_CLASS} [data-testid="chat-page"],
html.${ROOT_ENABLED_CLASS} [data-testid="sidebar"],
html.${ROOT_ENABLED_CLASS} [data-testid="page-header"],
html.${ROOT_ENABLED_CLASS} [data-testid="sticky-header"],
html.${ROOT_ENABLED_CLASS} [data-testid="composer-background"],
html.${ROOT_ENABLED_CLASS} [class*="from-bg-"],
html.${ROOT_ENABLED_CLASS} [class*="via-bg-"],
html.${ROOT_ENABLED_CLASS} [class*="to-bg-"] {
  background-color: transparent !important;
  background-image: none !important;
}

/* Override Claude Tailwind background wrapper tokens outside dialogs/popovers/code/composer */
html.${ROOT_ENABLED_CLASS} :where(.bg-bg-000, .bg-bg-100, .bg-bg-200, [class*="bg-bg-000"], [class*="bg-bg-100"]):not([role="dialog"]):not([role="alertdialog"]):not([role="menu"]):not([role="listbox"]):not([role="tooltip"]):not([data-radix-popper-content-wrapper]):not([data-radix-popper-content-wrapper] *):not([role="dialog"] *):not(pre):not(code):not(pre *):not([data-testid="chat-input-container"]):not([data-testid="composer"]) {
  background-color: transparent !important;
  background-image: none !important;
}

/* Preserve sidebar legibility lightly when open without hiding the wallpaper */
html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} :where(nav, aside, [data-testid="sidebar"]) > div {
  background-color: rgba(16, 15, 22, 0.28) !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_LIGHT_CLASS} :where(nav, aside, [data-testid="sidebar"]) > div {
  background-color: rgba(252, 249, 244, 0.34) !important;
}

/* Message bubble readability */
html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} :where([data-testid="user-message"], [data-testid="assistant-message"], .font-user-message, .font-claude-message, .font-claude-response) {
  background-color: rgba(24, 22, 31, 0.62) !important;
  backdrop-filter: blur(10px) saturate(120%);
  -webkit-backdrop-filter: blur(10px) saturate(120%);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_LIGHT_CLASS} :where([data-testid="user-message"], [data-testid="assistant-message"], .font-user-message, .font-claude-message, .font-claude-response) {
  background-color: rgba(255, 252, 247, 0.76) !important;
  backdrop-filter: blur(10px) saturate(120%);
  -webkit-backdrop-filter: blur(10px) saturate(120%);
  border: 1px solid rgba(24, 20, 16, 0.08);
  border-radius: 16px;
}

/* Preserve crisp modals, dialogs, dropdown menus, and tooltips */
html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} :where([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [data-radix-popper-content-wrapper] > *, [data-radix-dialog-content]) {
  background-color: rgba(26, 25, 32, 0.94) !important;
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

html.${ROOT_ENABLED_CLASS}.${ROOT_LIGHT_CLASS} :where([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [data-radix-popper-content-wrapper] > *, [data-radix-dialog-content]) {
  background-color: rgba(255, 253, 249, 0.96) !important;
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

/* Prompt composer: clean, subtle translucent rounded pill surface */
html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} :where([data-testid="chat-input-container"], [data-testid="composer"], form fieldset:has([data-testid="chat-input"]), form fieldset:has([contenteditable="true"]), form:has([data-testid="chat-input"]) > div:first-child, .canvas-claude-composer) {
  background-color: rgba(28, 26, 36, 0.64) !important;
  backdrop-filter: blur(16px) saturate(135%) !important;
  -webkit-backdrop-filter: blur(16px) saturate(135%) !important;
  border-radius: 24px !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28) !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_LIGHT_CLASS} :where([data-testid="chat-input-container"], [data-testid="composer"], form fieldset:has([data-testid="chat-input"]), form fieldset:has([contenteditable="true"]), form:has([data-testid="chat-input"]) > div:first-child, .canvas-claude-composer) {
  background-color: rgba(255, 253, 249, 0.78) !important;
  backdrop-filter: blur(16px) saturate(135%) !important;
  -webkit-backdrop-filter: blur(16px) saturate(135%) !important;
  border-radius: 24px !important;
  border: 1px solid rgba(28, 24, 20, 0.12) !important;
  box-shadow: 0 10px 28px rgba(24, 20, 16, 0.12) !important;
}

html.${ROOT_ENABLED_CLASS} :where([data-testid="chat-input"], [contenteditable="true"], form textarea) {
  background-color: transparent !important;
}
`.trim();
}
