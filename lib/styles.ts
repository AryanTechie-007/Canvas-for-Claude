export const ROOT_ENABLED_CLASS = "canvas-for-claude-enabled";
export const ROOT_DARK_CLASS = "canvas-for-claude-dark";
export const ROOT_LIGHT_CLASS = "canvas-for-claude-light";

export const STYLE_ELEMENT_ID = "canvas-for-claude-styles";
export const BACKDROP_ELEMENT_ID = "canvas-for-claude-backdrop";
export const MEDIA_ELEMENT_ID = "canvas-for-claude-media";
export const GRADIENT_ELEMENT_ID = "canvas-for-claude-gradient";

export const COMPOSER_ATTR = "data-canvas-claude-composer";
export const COMPOSER_BOUND_ATTR = "data-canvas-claude-composer-bound";
export const COMPOSER_WRAPPER_ATTR = "data-canvas-claude-composer-wrapper";
export const COMPOSER_PSEUDO_ATTR = "data-canvas-claude-composer-pseudo";
export const ANCESTOR_ATTR = "data-canvas-claude-ancestor";

export function buildContentCss(): string {
  return `
/* Canvas for Claude v2.0 - Zero-Lag Pure-CSS Workspace Engine */
html.${ROOT_ENABLED_CLASS} {
  --bg-primary: transparent !important;
  --main-surface-primary: transparent !important;
  --main-surface-secondary: transparent !important;
  --main-surface-tertiary: transparent !important;
  --bg-elevated-primary: transparent !important;
  --bg-elevated-secondary: transparent !important;
  --sidebar-surface-primary: transparent !important;
  --sidebar-surface: transparent !important;
  --sidebar-bg: transparent !important;
  --color-background-panel: transparent !important;
  --color-background-surface: transparent !important;
  --color-surface-primary: transparent !important;
  --color-surface-secondary: transparent !important;
  --color-surface-tertiary: transparent !important;
  --app-color-background-surface: transparent !important;
  --app-color-background-surface-under: transparent !important;
  --surface-primary: transparent !important;
  --surface-secondary: transparent !important;
  --surface-tertiary: transparent !important;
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
  contain: strict;
}

#${MEDIA_ELEMENT_ID} {
  position: absolute !important;
  inset: -24px !important;
  width: calc(100% + 48px) !important;
  height: calc(100% + 48px) !important;
  max-width: none !important;
  max-height: none !important;
  object-fit: cover !important;
  transform: scale(1.03);
  pointer-events: none !important;
  user-select: none !important;
}

#${GRADIENT_ELEMENT_ID} {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  pointer-events: none !important;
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

/* Keep Claude React tree above z-index: 0 backdrop without trapping Radix portals or dialogs */
html.${ROOT_ENABLED_CLASS} body > div:not(#${BACKDROP_ELEMENT_ID}):not([data-radix-portal]):not([role="dialog"]),
html.${ROOT_ENABLED_CLASS} body > main,
html.${ROOT_ENABLED_CLASS} body > section {
  position: relative;
  z-index: 1;
}

/* Transparent structural layout shells and traced layout ancestors (zero heavy :has() scans) */
html.${ROOT_ENABLED_CLASS} :where(
  #__next,
  #root,
  [data-testid="root"],
  [data-testid="chat-page"],
  [data-app-shell],
  main,
  [role="main"],
  [${ANCESTOR_ATTR}="true"]
) {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  body > div,
  #__next > div,
  div#root > div,
  [data-app-shell] > div
):not(
  #${BACKDROP_ELEMENT_ID},
  [data-testid="sidebar"],
  [data-testid="nav-sidebar"],
  [data-testid="mobile-sidebar"],
  [aria-label="Sidebar"],
  aside,
  nav,
  [role="dialog"],
  [role="menu"],
  [role="alertdialog"],
  [role="tooltip"],
  [data-radix-popper-content-wrapper],
  [data-radix-portal]
) {
  background-color: transparent !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  header,
  [data-testid="page-header"],
  [data-testid="sticky-header"]
):not([role="dialog"] *):not([role="menu"] *):not([role="alertdialog"] *) {
  background-color: transparent !important;
  background-image: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

html.${ROOT_ENABLED_CLASS} footer,
html.${ROOT_ENABLED_CLASS} footer > span[aria-hidden="true"],
html.${ROOT_ENABLED_CLASS} footer > div[aria-hidden="true"] {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

/* Clear Claude background wrapper tokens while preserving pills, buttons, code blocks, and dialogs */
html.${ROOT_ENABLED_CLASS} :where(
  .bg-bg-000,
  .bg-bg-100,
  .bg-bg-200,
  [class*="bg-bg-000"],
  [class*="bg-bg-100"],
  [class*="bg-bg-200"],
  [class*="from-bg-"],
  [class*="via-bg-"],
  [class*="to-bg-"],
  [class*="main-surface"],
  [class*="bg-surface-"]
):not(
  [data-testid="chat-input-container"],
  [data-testid="composer"],
  [data-composer-surface],
  [${COMPOSER_ATTR}="true"],
  [data-testid="sidebar"],
  [data-testid="nav-sidebar"],
  [data-testid="mobile-sidebar"],
  [aria-label="Sidebar"],
  aside,
  [role="dialog"],
  [role="dialog"] *,
  [role="alertdialog"],
  [role="alertdialog"] *,
  [role="menu"],
  [role="menu"] *,
  [role="listbox"],
  [role="listbox"] *,
  [role="tooltip"],
  [data-radix-popper-content-wrapper],
  [data-radix-popper-content-wrapper] *,
  pre,
  pre *,
  code,
  a,
  a *,
  button,
  button *
) {
  background-color: transparent !important;
  background-image: none !important;
}

/* Configurable sidebar surface: Clean (0% / transparent) or Frosted Glass (1%–100%) */
html.${ROOT_ENABLED_CLASS} :where(
  [data-testid="sidebar"],
  [data-testid="nav-sidebar"],
  [data-testid="mobile-sidebar"],
  [aria-label="Sidebar"],
  aside:not([role="dialog"] *):not([role="menu"] *):not([data-testid="sidebar"] *)
),
html.${ROOT_ENABLED_CLASS} :where(nav):not(aside *):not([data-testid="sidebar"] *):not([data-testid="nav-sidebar"] *):not([data-testid="mobile-sidebar"] *):not([aria-label="Sidebar"] *):not([role="dialog"] *):not([role="menu"] *):not([role="alertdialog"] *) {
  --sidebar-surface-primary: transparent !important;
  --sidebar-surface: transparent !important;
  --sidebar-bg: transparent !important;
  --bg-elevated-secondary: transparent !important;
  --bg-elevated-primary: transparent !important;
  --bg-secondary: transparent !important;
  background: none !important;
  background-image: none !important;
  background-color: var(--canvas-sidebar-bg, transparent) !important;
  backdrop-filter: var(--canvas-sidebar-blur, none) !important;
  -webkit-backdrop-filter: var(--canvas-sidebar-blur, none) !important;
}

/* Inner structural sidebar layers stay transparent (no opaque slabs, header seams, or nested blur) */
html.${ROOT_ENABLED_CLASS} :where(
  [data-testid="sidebar"],
  [data-testid="nav-sidebar"],
  [data-testid="mobile-sidebar"],
  [aria-label="Sidebar"],
  aside:not([role="dialog"] *):not([role="menu"] *):not([data-testid="sidebar"] *),
  nav:not(aside *):not([data-testid="sidebar"] *):not([data-testid="nav-sidebar"] *):not([data-testid="mobile-sidebar"] *):not([aria-label="Sidebar"] *):not([role="dialog"] *):not([role="menu"] *)
) :where(
  nav,
  aside,
  header,
  footer,
  #sidebar-header,
  [class*="sidebar-"],
  [class*="sticky"],
  [class*="bg-gradient"]
):not(a):not(button):not([role="button"]):not([role="menu"]):not([role="dialog"]) {
  --sidebar-surface-primary: transparent !important;
  --sidebar-surface: transparent !important;
  --sidebar-bg: transparent !important;
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  [data-testid="sidebar"] > div,
  [data-testid="nav-sidebar"] > div,
  [data-testid="mobile-sidebar"] > div,
  [aria-label="Sidebar"] > div,
  aside:not([role="dialog"] *):not([role="menu"] *) > div,
  aside:not([role="dialog"] *):not([role="menu"] *) > nav > div
):not([role="menu"]):not([role="dialog"]):not(a):not(button):not([role="button"]) {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  [data-testid="sidebar"],
  [data-testid="nav-sidebar"],
  [data-testid="mobile-sidebar"],
  [aria-label="Sidebar"],
  aside:not([role="dialog"] *):not([role="menu"] *)
) :where([class*="scroll"], [class*="fade"])::before,
html.${ROOT_ENABLED_CLASS} :where(
  [data-testid="sidebar"],
  [data-testid="nav-sidebar"],
  [data-testid="mobile-sidebar"],
  [aria-label="Sidebar"],
  aside:not([role="dialog"] *):not([role="menu"] *)
) :where([class*="scroll"], [class*="fade"])::after {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

/* Message bubble readability */
html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} :where(
  [data-testid="user-message"],
  [data-testid="assistant-message"],
  .font-user-message,
  .font-claude-message,
  .font-claude-response
) {
  background-color: rgba(24, 22, 31, 0.62) !important;
  backdrop-filter: blur(10px) saturate(120%);
  -webkit-backdrop-filter: blur(10px) saturate(120%);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_LIGHT_CLASS} :where(
  [data-testid="user-message"],
  [data-testid="assistant-message"],
  .font-user-message,
  .font-claude-message,
  .font-claude-response
) {
  background-color: rgba(255, 252, 247, 0.76) !important;
  backdrop-filter: blur(10px) saturate(120%);
  -webkit-backdrop-filter: blur(10px) saturate(120%);
  border: 1px solid rgba(24, 20, 16, 0.08);
  border-radius: 16px;
}

/* Preserve crisp modals, dialogs, dropdown menus, and tooltips */
html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} :where(
  [role="dialog"]:not([data-testid="mobile-sidebar"]):not([data-testid="sidebar"]):not(#stage-popover-sidebar),
  [role="alertdialog"],
  [role="menu"],
  [role="listbox"],
  [role="tooltip"],
  [data-radix-popper-content-wrapper] > *,
  [data-radix-dialog-content]
) {
  background-color: rgba(26, 25, 32, 0.94) !important;
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

html.${ROOT_ENABLED_CLASS}.${ROOT_LIGHT_CLASS} :where(
  [role="dialog"]:not([data-testid="mobile-sidebar"]):not([data-testid="sidebar"]):not(#stage-popover-sidebar),
  [role="alertdialog"],
  [role="menu"],
  [role="listbox"],
  [role="tooltip"],
  [data-radix-popper-content-wrapper] > *,
  [data-radix-dialog-content]
) {
  background-color: rgba(255, 253, 249, 0.96) !important;
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

/* Prompt composer: clean translucent rounded pill surface without rectangular outer wrapper boxes */
html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} :where(
  [data-testid="chat-input-container"],
  [data-testid="composer"],
  [data-composer-surface],
  [${COMPOSER_ATTR}="true"]
):not([${COMPOSER_WRAPPER_ATTR}="true"]) {
  background-color: rgba(28, 26, 36, 0.64) !important;
  backdrop-filter: blur(16px) saturate(135%) !important;
  -webkit-backdrop-filter: blur(16px) saturate(135%) !important;
  border-radius: 24px !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28) !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_LIGHT_CLASS} :where(
  [data-testid="chat-input-container"],
  [data-testid="composer"],
  [data-composer-surface],
  [${COMPOSER_ATTR}="true"]
):not([${COMPOSER_WRAPPER_ATTR}="true"]) {
  background-color: rgba(255, 253, 249, 0.78) !important;
  backdrop-filter: blur(16px) saturate(135%) !important;
  -webkit-backdrop-filter: blur(16px) saturate(135%) !important;
  border-radius: 24px !important;
  border: 1px solid rgba(28, 24, 20, 0.12) !important;
  box-shadow: 0 10px 28px rgba(24, 20, 16, 0.12) !important;
}

html.${ROOT_ENABLED_CLASS} [${COMPOSER_WRAPPER_ATTR}="true"] {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

html.${ROOT_ENABLED_CLASS} form[${COMPOSER_WRAPPER_ATTR}="true"] {
  border-color: transparent !important;
  box-shadow: none !important;
}

html.${ROOT_ENABLED_CLASS} [${COMPOSER_PSEUDO_ATTR}="true"]::before,
html.${ROOT_ENABLED_CLASS} [${COMPOSER_PSEUDO_ATTR}="true"]::after {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  [data-testid="chat-input"],
  [data-testid="composer"] textarea,
  [${COMPOSER_ATTR}="true"] textarea,
  [data-testid="composer"] [contenteditable="true"],
  [${COMPOSER_ATTR}="true"] [contenteditable="true"],
  form textarea
) {
  background-color: transparent !important;
}
`.trim();
}
