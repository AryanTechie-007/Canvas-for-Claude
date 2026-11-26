#!/usr/bin/env node
/**
 * End-to-end Chromium Manifest V3 & CDP verification suite for Canvas for Claude.
 */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "build", "chrome-mv3-prod");

function findChromeBinary() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    path.join(
      process.env.LOCALAPPDATA || "",
      "Google\\Chrome\\Application\\chrome.exe"
    ),
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    "Could not locate a Chromium/Chrome binary. Set CHROME_PATH environment variable."
  );
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.eventHandlers = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });

    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id !== undefined) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(
              new Error(`${entry.method}: ${msg.error.message || JSON.stringify(msg.error)}`)
            );
          } else {
            entry.resolve(msg.result);
          }
        }
        return;
      }

      if (msg.method) {
        const key = `${msg.sessionId || ""}:${msg.method}`;
        const list = this.eventHandlers.get(key) || [];
        for (const fn of list) {
          fn(msg.params, msg.sessionId);
        }
        const globalList = this.eventHandlers.get(`*:${msg.method}`) || [];
        for (const fn of globalList) {
          fn(msg.params, msg.sessionId);
        }
      }
    });
  }

  send(method, params = {}, sessionId = undefined) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(payload));
    });
  }

  on(method, handler, sessionId = "*") {
    const key = `${sessionId}:${method}`;
    const list = this.eventHandlers.get(key) || [];
    list.push(handler);
    this.eventHandlers.set(key, list);
  }

  async evalInSession(sessionId, expression) {
    const res = await this.send(
      "Runtime.evaluate",
      {
        expression,
        awaitPromise: true,
        returnByValue: true
      },
      sessionId
    );
    if (res.exceptionDetails) {
      const desc =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        "Runtime.evaluate exception";
      throw new Error(desc);
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // Ignore close errors
    }
  }
}

async function waitFor(fn, timeoutMs = 8000, intervalMs = 100, label = "condition") {
  const start = Date.now();
  let lastVal;
  while (Date.now() - start < timeoutMs) {
    lastVal = await fn();
    if (lastVal) return lastVal;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${label} (last=${JSON.stringify(lastVal)})`);
}

function buildMockClaudeHtml(initialPath = "/chat/chat-alpha", title = "Alpha Architecture Discussion - Claude") {
  return `<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    :root { --bg-100: #1f1e24; }
    html, body { margin: 0; padding: 0; background-color: rgb(31, 30, 36); color: #f4f2ed; font-family: system-ui, sans-serif; }
    .bg-bg-100 { background-color: rgb(31, 30, 36); }
    main { min-height: 100vh; display: flex; flex-direction: column; justify-content: space-between; padding: 24px; }
    [role="dialog"] { background-color: rgb(42, 40, 48); padding: 16px; border-radius: 12px; }
    [data-testid="composer"] { background-color: rgb(45, 43, 52); border-radius: 8px; padding: 12px 16px; }
  </style>
</head>
<body class="bg-bg-100">
  <div id="__next" class="bg-bg-100">
    <aside data-testid="sidebar" class="bg-bg-100">
      <nav>
        <a href="/chat/chat-alpha" aria-current="${initialPath === "/chat/chat-alpha" ? "page" : "false"}">Alpha Architecture Discussion</a>
        <a href="/chat/chat-beta" aria-current="${initialPath === "/chat/chat-beta" ? "page" : "false"}">Beta Shader Notes</a>
        <a href="/project/proj-1">Design Project</a>
        <a href="/share/share-9">Shared Snippet</a>
      </nav>
    </aside>
    <main data-testid="chat-page" class="bg-bg-100">
      <header data-testid="page-header" class="bg-bg-100"><h1>Claude</h1></header>
      <section>
        <div data-testid="user-message">Design a serene workspace.</div>
        <div data-testid="assistant-message">Here is your customizable canvas.</div>
      </section>
      <div role="dialog" aria-label="Settings modal">Modal Content</div>
      <footer class="bg-bg-100">
        <form>
          <fieldset data-testid="composer">
            <div data-testid="chat-input" contenteditable="true">Ask Claude...</div>
          </fieldset>
        </form>
      </footer>
    </main>
  </div>
</body>
</html>`;
}

function verifyManifestV3Build() {
  console.log("[1/8] Verifying Manifest V3 build output...");
  const manifestPath = path.join(DIST_DIR, "manifest.json");
  assert.ok(fs.existsSync(manifestPath), `Missing built manifest at ${manifestPath}`);

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8"));

  assert.equal(manifest.manifest_version, 3, "manifest_version must be 3");
  assert.equal(manifest.name, "Canvas for Claude");
  assert.equal(manifest.version, pkg.version);
  assert.ok(manifest.permissions.includes("storage"), "Missing storage permission");
  assert.ok(manifest.permissions.includes("unlimitedStorage"), "Missing unlimitedStorage permission");
  assert.ok(
    manifest.host_permissions.includes("https://claude.ai/*"),
    "Missing https://claude.ai/* host permission"
  );

  const cs = (manifest.content_scripts || []).find((entry) =>
    (entry.matches || []).includes("https://claude.ai/*")
  );
  assert.ok(cs, "Missing content_scripts entry for https://claude.ai/*");
  assert.equal(cs.run_at, "document_idle");
  for (const jsFile of cs.js || []) {
    assert.ok(fs.existsSync(path.join(DIST_DIR, jsFile)), `Missing content script file ${jsFile}`);
  }

  assert.ok(manifest.action?.default_popup, "Missing action.default_popup");
  assert.ok(
    fs.existsSync(path.join(DIST_DIR, manifest.action.default_popup)),
    "Missing built popup HTML"
  );
  const optionsPage = manifest.options_ui?.page || manifest.options_page;
  assert.ok(optionsPage, "Missing options page in manifest");
  assert.ok(
    fs.existsSync(path.join(DIST_DIR, optionsPage)),
    "Missing built options HTML"
  );
  console.log("  ✓ Manifest V3 build output verified");
}

async function launchChromeWithCdp(chromePath) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "canvas-claude-test-"));
  const proc = spawn(
    chromePath,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "--enable-unsafe-extension-debugging",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--window-size=1280,800",
      "about:blank"
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = "";
    const timer = setTimeout(() => {
      reject(new Error(`Chrome did not expose DevTools WebSocket in time.\n${stderr}`));
    }, 15000);

    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });

    proc.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited prematurely with code ${code}.\n${stderr}`));
    });
  });

  const cdp = new CDPClient(wsUrl);
  await cdp.connect();

  const cleanup = async () => {
    try {
      await Promise.race([
        cdp.send("Browser.close"),
        new Promise((r) => setTimeout(r, 1500))
      ]);
    } catch {
      // Ignore
    }
    cdp.close();
    if (!proc.killed) {
      proc.kill();
    }
    await new Promise((r) => setTimeout(r, 300));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    } catch {
      // Best-effort temp cleanup on Windows
    }
  };

  return { cdp, cleanup };
}

async function runTests() {
  verifyManifestV3Build();

  const chromePath = findChromeBinary();
  console.log(`[2/8] Launching headless Chromium (${chromePath})...`);
  const { cdp, cleanup } = await launchChromeWithCdp(chromePath);

  try {
    const loadRes = await cdp.send("Extensions.loadUnpacked", { path: DIST_DIR });
    const extensionId = loadRes.id;
    assert.ok(extensionId, "Failed to load unpacked extension via CDP");
    console.log(`  ✓ Loaded extension id=${extensionId}`);

    // Create target tab for mocked https://claude.ai/*
    const { targetId: claudeTargetId } = await cdp.send("Target.createTarget", {
      url: "about:blank"
    });
    const { sessionId: claudeSession } = await cdp.send("Target.attachToTarget", {
      targetId: claudeTargetId,
      flatten: true
    });

    await cdp.send("Page.enable", {}, claudeSession);
    await cdp.send("Runtime.enable", {}, claudeSession);
    await cdp.send(
      "Fetch.enable",
      {
        patterns: [
          { urlPattern: "https://claude.ai/*" },
          { urlPattern: "https://media.example.test/*" }
        ]
      },
      claudeSession
    );

    cdp.on(
      "Fetch.requestPaused",
      async (params) => {
        const reqUrl = params.request.url;
        if (reqUrl.startsWith("https://claude.ai/")) {
          const parsed = new URL(reqUrl);
          const body = buildMockClaudeHtml(parsed.pathname);
          await cdp.send(
            "Fetch.fulfillRequest",
            {
              requestId: params.requestId,
              responseCode: 200,
              responseHeaders: [
                { name: "Content-Type", value: "text/html; charset=utf-8" }
              ],
              body: Buffer.from(body, "utf8").toString("base64")
            },
            claudeSession
          );
          return;
        }

        if (reqUrl.startsWith("https://media.example.test/")) {
          // Serve minimal valid 1x1 PNG for external image URL checks
          const png1x1 =
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
          await cdp.send(
            "Fetch.fulfillRequest",
            {
              requestId: params.requestId,
              responseCode: 200,
              responseHeaders: [{ name: "Content-Type", value: "image/png" }],
              body: png1x1
            },
            claudeSession
          );
          return;
        }

        await cdp.send("Fetch.continueRequest", { requestId: params.requestId }, claudeSession);
      },
      claudeSession
    );

    console.log("[3/8] Navigating to https://claude.ai/chat/chat-alpha & verifying backdrop injection...");
    await cdp.send(
      "Page.navigate",
      { url: "https://claude.ai/chat/chat-alpha" },
      claudeSession
    );

    const injectedState = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `(() => {
          const backdrop = document.getElementById("canvas-for-claude-backdrop");
          const media = document.getElementById("canvas-for-claude-media");
          const grad = document.getElementById("canvas-for-claude-gradient");
          const styleEl = document.getElementById("canvas-for-claude-styles");
          if (!backdrop || !media || !grad || !styleEl) return null;
          const bStyle = getComputedStyle(backdrop);
          const mainStyle = getComputedStyle(document.querySelector("main"));
          const composer = document.querySelector('[data-testid="composer"]');
          const composerStyle = getComputedStyle(composer);
          const dialogStyle = getComputedStyle(document.querySelector('[role="dialog"]'));
          return {
            enabledClass: document.documentElement.classList.contains("canvas-for-claude-enabled"),
            darkClass: document.documentElement.classList.contains("canvas-for-claude-dark"),
            backdropTag: backdrop.tagName,
            pointerEvents: bStyle.pointerEvents,
            position: bStyle.position,
            zIndex: bStyle.zIndex,
            width: Math.round(backdrop.getBoundingClientRect().width),
            height: Math.round(backdrop.getBoundingClientRect().height),
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
            mediaTag: media.tagName,
            mediaSrcPrefix: (media.getAttribute("src") || "").slice(0, 24),
            mediaComplete: media.complete,
            mediaNaturalWidth: media.naturalWidth,
            mainBg: mainStyle.backgroundColor,
            composerBg: composerStyle.backgroundColor,
            composerRadius: composerStyle.borderRadius,
            composerBackdropFilter: composerStyle.backdropFilter || composerStyle.webkitBackdropFilter || "",
            dialogBg: dialogStyle.backgroundColor
          };
        })()`
      );
    }, 10000, 100, "backdrop injection");

    assert.equal(injectedState.enabledClass, true, "Root enabled class missing");
    assert.equal(injectedState.darkClass, true, "Dark theme class missing");
    assert.equal(injectedState.pointerEvents, "none");
    assert.equal(injectedState.position, "fixed");
    assert.equal(injectedState.zIndex, "0");
    assert.equal(injectedState.width, injectedState.innerWidth);
    assert.equal(injectedState.height, injectedState.innerHeight);
    assert.equal(injectedState.mediaTag, "IMG");
    assert.ok(injectedState.mediaSrcPrefix.startsWith("data:image/"));
    assert.equal(injectedState.mainBg, "rgba(0, 0, 0, 0)", "Main wrapper should be transparent");
    assert.equal(injectedState.composerRadius, "24px", "Composer should have rounded pill border radius");
    assert.ok(
      injectedState.composerBackdropFilter.includes("blur("),
      `Expected frosted blur on composer, got: ${injectedState.composerBackdropFilter}`
    );
    assert.notEqual(injectedState.dialogBg, "rgba(0, 0, 0, 0)", "Modal/dialog should preserve readability");
    console.log("  ✓ Backdrop layer, DOM transparency, and composer pill styling verified");

    console.log("[4/8] Opening popup.html & testing scope auto-selection, preset/sliders/video updates...");
    const { targetId: popupTargetId } = await cdp.send("Target.createTarget", {
      url: `chrome-extension://${extensionId}/popup.html`
    });
    const { sessionId: popupSession } = await cdp.send("Target.attachToTarget", {
      targetId: popupTargetId,
      flatten: true
    });
    await cdp.send("Runtime.enable", {}, popupSession);

    const popupInit = await waitFor(async () => {
      return cdp.evalInSession(
        popupSession,
        `(() => {
          const tabChat = document.querySelector('[data-testid="scope-tab-chat"]');
          const banner = document.querySelector('[data-testid="context-banner"]');
          if (!tabChat || !banner) return null;
          if (!banner.textContent.includes("Alpha Architecture Discussion")) return null;
          return {
            chatSelected: tabChat.getAttribute("aria-selected"),
            bannerText: banner.textContent
          };
        })()`
      );
    }, 8000, 100, "popup chat context load");
    assert.equal(popupInit.chatSelected, "true", "This Chat tab should auto-select on /chat/ URLs");

    // Click Animated Aurora GIF preset in popup
    await cdp.evalInSession(
      popupSession,
      `document.querySelector('[data-testid="preset-aurora"]').click()`
    );

    const gifApplied = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `(() => {
          const media = document.getElementById("canvas-for-claude-media");
          return media && media.tagName === "IMG" && (media.getAttribute("src") || "").startsWith("data:image/gif")
            ? media.getAttribute("src").slice(0, 32)
            : null;
        })()`
      );
    }, 6000, 100, "animated GIF preset update");
    assert.ok(gifApplied.startsWith("data:image/gif"));

    // Update sliders (opacity, blur, gradient) via popup React inputs
    await cdp.evalInSession(
      popupSession,
      `(() => {
        function setSlider(testId, val) {
          const el = document.querySelector('[data-testid="' + testId + '"]');
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
          setter.call(el, String(val));
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }
        setSlider("slider-opacity", 0.42);
        setSlider("slider-blur", 18);
        setSlider("slider-gradient", 0.77);
      })()`
    );

    const sliderUpdated = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `(() => {
          const media = document.getElementById("canvas-for-claude-media");
          const grad = document.getElementById("canvas-for-claude-gradient");
          if (!media || !grad) return null;
          if (media.style.opacity !== "0.42" || media.style.filter !== "blur(18px)" || grad.style.opacity !== "0.77") {
            return null;
          }
          return {
            opacity: media.style.opacity,
            filter: media.style.filter,
            gradOpacity: grad.style.opacity
          };
        })()`
      );
    }, 6000, 100, "real-time slider application");
    assert.deepEqual(sliderUpdated, {
      opacity: "0.42",
      filter: "blur(18px)",
      gradOpacity: "0.77"
    });

    // Apply a custom MP4 video URL via popup Custom Web URL form
    await cdp.evalInSession(
      popupSession,
      `(() => {
        const input = document.querySelector('[data-testid="custom-url-input"]');
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        setter.call(input, "https://media.example.test/ambient-loop.mp4");
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        document.querySelector('[data-testid="custom-url-apply"]').click();
      })()`
    );

    const videoApplied = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `(() => {
          const media = document.getElementById("canvas-for-claude-media");
          if (!media || media.tagName !== "VIDEO") return null;
          return {
            tagName: media.tagName,
            src: media.getAttribute("src"),
            autoplay: media.autoplay,
            loop: media.loop,
            muted: media.muted,
            playsInline: media.playsInline
          };
        })()`
      );
    }, 6000, 100, "video wallpaper element");
    assert.equal(videoApplied.tagName, "VIDEO");
    assert.equal(videoApplied.src, "https://media.example.test/ambient-loop.mp4");
    assert.equal(videoApplied.autoplay, true);
    assert.equal(videoApplied.loop, true);
    assert.equal(videoApplied.muted, true);
    assert.equal(videoApplied.playsInline, true);

    // Check Saved Backgrounds & Per-Chat Manager in popup
    const managerCheck = await waitFor(async () => {
      return cdp.evalInSession(
        popupSession,
        `(() => {
          const saved = document.querySelector('[data-testid="saved-item-0"]');
          const chatRow = document.querySelector('[data-testid="chat-override-chat:chat-alpha"]');
          if (!saved || !chatRow) return null;
          return {
            hasSaved: true,
            chatRowText: chatRow.textContent
          };
        })()`
      );
    }, 6000, 100, "saved background & per-chat manager entry");
    assert.ok(managerCheck.chatRowText.includes("Alpha Architecture Discussion"));

    // Upload a local PNG media file via file input and verify data URL conversion + saved list addition
    await cdp.evalInSession(
      popupSession,
      `(() => {
        const b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
        const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const file = new File([bin], "local-upload.png", { type: "image/png" });
        const dt = new DataTransfer();
        dt.items.add(file);
        const input = document.querySelector('[data-testid="upload-media-input"]');
        input.files = dt.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      })()`
    );

    const localUploadApplied = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `(() => {
          const media = document.getElementById("canvas-for-claude-media");
          return media && media.tagName === "IMG" && (media.getAttribute("src") || "").startsWith("data:image/png")
            ? media.getAttribute("src")
            : null;
        })()`
      );
    }, 6000, 100, "local media data URL upload");
    assert.ok(localUploadApplied.startsWith("data:image/png;base64,"));

    // Delete the newly uploaded saved item from Saved Backgrounds list, then re-apply MP4 URL for routing tests
    await waitFor(async () => {
      return cdp.evalInSession(
        popupSession,
        `Boolean(document.querySelector('[data-testid="saved-item-1"]'))`
      );
    }, 5000, 100, "two saved backgrounds present");
    await cdp.evalInSession(
      popupSession,
      `document.querySelector('[data-testid="saved-delete-0"]').click()`
    );
    await waitFor(async () => {
      return cdp.evalInSession(
        popupSession,
        `!document.querySelector('[data-testid="saved-item-1"]')`
      );
    }, 5000, 100, "saved background deletion");

    // Apply MP4 URL again for chat-alpha before SPA routing check
    await cdp.evalInSession(
      popupSession,
      `document.querySelector('[data-testid="saved-item-0"] .saved-apply-btn').click()`
    );
    await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `(() => {
          const media = document.getElementById("canvas-for-claude-media");
          return media && media.tagName === "VIDEO" ? true : null;
        })()`
      );
    }, 5000, 100, "re-apply saved MP4 video");

    console.log("  ✓ Popup presets, GIF, local upload, video, sliders, saved list, and per-chat manager verified");

    console.log("[5/8] Verifying SPA routing & per-chat wallpaper switching...");
    await cdp.evalInSession(
      claudeSession,
      `(() => {
        document.title = "Beta Shader Notes - Claude";
        history.pushState({}, "", "/chat/chat-beta");
      })()`
    );

    const switchedToBeta = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `(() => {
          const media = document.getElementById("canvas-for-claude-media");
          if (!media || media.tagName !== "IMG") return null;
          return { tagName: media.tagName, opacity: media.style.opacity, filter: media.style.filter };
        })()`
      );
    }, 6000, 100, "fallback to global default on chat-beta");
    assert.equal(switchedToBeta.tagName, "IMG");
    assert.equal(switchedToBeta.opacity, "0.85");
    assert.equal(switchedToBeta.filter, "none");

    // Verify /project/:id, /share/:id, / routes via GET_CHAT_CONTEXT from popup
    for (const [routePath, expectedKey] of [
      ["/project/proj-1", "project:proj-1"],
      ["/share/share-9", "share:share-9"],
      ["/", null]
    ]) {
      await cdp.evalInSession(
        claudeSession,
        `history.pushState({}, "", ${JSON.stringify(routePath)})`
      );
      const ctxRes = await cdp.evalInSession(
        popupSession,
        `new Promise((resolve) => {
          chrome.tabs.query({ url: "https://claude.ai/*" }, (tabs) => {
            chrome.tabs.sendMessage(tabs[0].id, { type: "GET_CHAT_CONTEXT" }, resolve);
          });
        })`
      );
      assert.equal(ctxRes.chatKey, expectedKey, `Expected chatKey ${expectedKey} for ${routePath}`);
    }

    // Navigate back to chat-alpha and verify custom video wallpaper restores
    await cdp.evalInSession(
      claudeSession,
      `history.pushState({}, "", "/chat/chat-alpha")`
    );
    const restoredAlpha = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `(() => {
          const media = document.getElementById("canvas-for-claude-media");
          return media && media.tagName === "VIDEO" ? media.getAttribute("src") : null;
        })()`
      );
    }, 6000, 100, "restore chat-alpha video wallpaper");
    assert.equal(restoredAlpha, "https://media.example.test/ambient-loop.mp4");
    console.log("  ✓ Per-chat, project, share, and home SPA routing verified");

    console.log("[6/8] Verifying theme switching (dark -> light)...");
    await cdp.evalInSession(
      claudeSession,
      `(() => {
        document.documentElement.classList.remove("dark");
        document.documentElement.classList.add("light");
      })()`
    );
    const lightApplied = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `document.documentElement.classList.contains("canvas-for-claude-light")`
      );
    }, 5000, 100, "light theme class");
    assert.equal(lightApplied, true);
    console.log("  ✓ Light/dark theme synchronization verified");

    console.log("[7/8] Verifying MutationObserver DOM recovery & enable/disable toggle...");
    await cdp.evalInSession(
      claudeSession,
      `(() => {
        document.getElementById("canvas-for-claude-backdrop")?.remove();
        document.getElementById("canvas-for-claude-styles")?.remove();
        document.documentElement.classList.remove("canvas-for-claude-enabled");
      })()`
    );

    const recovered = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `Boolean(
          document.getElementById("canvas-for-claude-backdrop") &&
          document.getElementById("canvas-for-claude-media") &&
          document.getElementById("canvas-for-claude-styles") &&
          document.documentElement.classList.contains("canvas-for-claude-enabled")
        )`
      );
    }, 5000, 100, "DOM mutation recovery");
    assert.equal(recovered, true);

    // Disable via popup toggle and verify clean teardown
    await cdp.evalInSession(
      popupSession,
      `document.querySelector('[data-testid="enable-toggle"]').click()`
    );
    const tornDown = await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `Boolean(
          !document.getElementById("canvas-for-claude-backdrop") &&
          !document.getElementById("canvas-for-claude-styles") &&
          !document.documentElement.classList.contains("canvas-for-claude-enabled")
        )`
      );
    }, 5000, 100, "clean disable teardown");
    assert.equal(tornDown, true);

    // Re-enable and verify Reset This Chat to Default + Clear All buttons
    await cdp.evalInSession(
      popupSession,
      `document.querySelector('[data-testid="enable-toggle"]').click()`
    );
    await waitFor(async () => {
      return cdp.evalInSession(
        claudeSession,
        `Boolean(document.getElementById("canvas-for-claude-backdrop"))`
      );
    }, 5000, 100, "re-enable backdrop");

    await cdp.evalInSession(
      popupSession,
      `document.querySelector('[data-testid="reset-this-chat-btn"]').click()`
    );
    const resetWorked = await waitFor(async () => {
      return cdp.evalInSession(
        popupSession,
        `!document.querySelector('[data-testid="chat-override-chat:chat-alpha"]')`
      );
    }, 5000, 100, "reset chat override");
    assert.equal(resetWorked, true);

    console.log("  ✓ DOM mutation recovery, toggle teardown, and reset controls verified");

    console.log("[8/8] Verifying Options page renders README.md via marked...");
    const { targetId: optionsTargetId } = await cdp.send("Target.createTarget", {
      url: `chrome-extension://${extensionId}/options.html`
    });
    const { sessionId: optionsSession } = await cdp.send("Target.attachToTarget", {
      targetId: optionsTargetId,
      flatten: true
    });
    await cdp.send("Runtime.enable", {}, optionsSession);

    const optionsContent = await waitFor(async () => {
      return cdp.evalInSession(
        optionsSession,
        `(() => {
          const el = document.querySelector('[data-testid="options-readme"]');
          if (!el) return null;
          const h1 = el.querySelector("h1")?.textContent || "";
          const h2s = Array.from(el.querySelectorAll("h2")).map((n) => n.textContent);
          return { h1, h2s };
        })()`
      );
    }, 6000, 100, "options README render");

    assert.equal(optionsContent.h1, "Canvas for Claude");
    assert.ok(optionsContent.h2s.includes("Features"));
    assert.ok(optionsContent.h2s.includes("Privacy & Permissions"));
    console.log("  ✓ Options page README rendering verified");

    console.log("\nALL BROWSER TESTS PASSED.");
  } finally {
    await cleanup();
  }
}

runTests().catch((err) => {
  console.error("\nBROWSER TEST FAILED:\n", err);
  process.exit(1);
});
