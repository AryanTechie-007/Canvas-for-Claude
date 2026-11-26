import type { ChatBackgroundEntry, RouteType } from "./types";

export interface ResolvedChatRoute {
  chatKey: string | null;
  routeType: RouteType;
  id: string | null;
  pathname: string;
}

const GENERIC_TITLES = new Set([
  "",
  "claude",
  "new chat",
  "chats",
  "projects",
  "recents",
  "artifacts"
]);

export function resolveChatKeyFromUrl(urlOrPath: string): ResolvedChatRoute {
  let pathname = "/";
  try {
    const parsed = new URL(urlOrPath, "https://claude.ai");
    pathname = parsed.pathname || "/";
  } catch {
    pathname = urlOrPath.split(/[?#]/)[0] || "/";
  }

  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }

  const chatMatch = pathname.match(/^\/chat\/([^/?#]+)(?:\/.*)?$/);
  if (chatMatch?.[1]) {
    const id = decodeURIComponent(chatMatch[1]);
    return {
      chatKey: `chat:${id}`,
      routeType: "chat",
      id,
      pathname
    };
  }

  const projectMatch = pathname.match(/^\/project\/([^/?#]+)(?:\/.*)?$/);
  if (projectMatch?.[1]) {
    const id = decodeURIComponent(projectMatch[1]);
    return {
      chatKey: `project:${id}`,
      routeType: "project",
      id,
      pathname
    };
  }

  const shareMatch = pathname.match(/^\/share\/([^/?#]+)(?:\/.*)?$/);
  if (shareMatch?.[1]) {
    const id = decodeURIComponent(shareMatch[1]);
    return {
      chatKey: `share:${id}`,
      routeType: "share",
      id,
      pathname
    };
  }

  return {
    chatKey: null,
    routeType: "default",
    id: null,
    pathname
  };
}

function cleanCandidateTitle(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/\s+/g, " ")
    .replace(/\s*[-|–—]\s*Claude\s*$/i, "")
    .trim();

  if (!cleaned || GENERIC_TITLES.has(cleaned.toLowerCase())) {
    return null;
  }
  return cleaned;
}

export function extractChatTitleFromDom(
  doc: Document,
  chatKey: string | null
): string | null {
  if (!doc) return null;

  if (chatKey) {
    const colonIdx = chatKey.indexOf(":");
    const routeKind = colonIdx > 0 ? chatKey.slice(0, colonIdx) : "";
    const id = colonIdx > 0 ? chatKey.slice(colonIdx + 1) : chatKey;
    const expectedPath = routeKind ? `/${routeKind}/${id}` : "";

    if (expectedPath) {
      const links = Array.from(
        doc.querySelectorAll<HTMLAnchorElement>(
          `nav a[href*="${expectedPath}"], aside a[href*="${expectedPath}"], a[href="${expectedPath}"], a[href^="${expectedPath}?"]`
        )
      );
      for (const link of links) {
        const candidate = cleanCandidateTitle(
          link.getAttribute("aria-label") || link.textContent
        );
        if (candidate) return candidate;
      }
    }

    const activeSelectors = [
      'nav a[aria-current="page"]',
      'aside a[aria-current="page"]',
      '[data-testid="chat-title"]',
      '[data-testid="conversation-title"]',
      'header [data-testid="chat-menu-trigger"]',
      'header h1',
      'header h2'
    ];
    for (const selector of activeSelectors) {
      const el = doc.querySelector(selector);
      const candidate = cleanCandidateTitle(el?.textContent);
      if (candidate) return candidate;
    }
  }

  return cleanCandidateTitle(doc.title);
}

export function formatChatLabel(
  chatKey: string,
  entry?: ChatBackgroundEntry | null
): string {
  const title = entry?.title?.trim();
  if (title) return title;
  return chatKey;
}
