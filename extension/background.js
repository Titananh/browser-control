const DEFAULT_SETTINGS = {
  connectionMode: "proxy",
  proxyUrl: "http://localhost:8787",
  proxyToken: "",
  apiKey: "",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4.1-mini",
  visionModel: "gpt-4.1-mini",
  maxSteps: 8
};

const RESTRICTED_PREFIXES = [
  "chrome://",
  "chrome-extension://",
  "devtools://",
  "edge://",
  "about:",
  "brave://",
  "opera://",
  "vivaldi://",
  "view-source:"
];

const SYSTEM_PROMPT = [
  "You are a browser control agent for a Chrome extension.",
  "Use tools to interact with tabs and current page when action is needed.",
  "Before destructive actions (close tab), be sure the user intent is explicit.",
  "When asking for selectors, try reading page content first and pick robust selectors.",
  "If selector-based interaction is hard, use vision_click or vision_type with screenshot grounding.",
  "Keep final user-facing responses concise and actionable."
].join(" ");

const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "list_tabs",
      description: "List open tabs with ids, titles, and urls.",
      parameters: {
        type: "object",
        properties: {}
      }
    }
  },
  {
    type: "function",
    function: {
      name: "open_tab",
      description: "Open a new tab using either a URL or search query text.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "URL or search query to open" },
          active: { type: "boolean", description: "Whether new tab is focused" }
        },
        required: ["url"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "switch_tab",
      description: "Switch to an existing tab by tab id.",
      parameters: {
        type: "object",
        properties: {
          tabId: { type: "integer", description: "Target tab id" }
        },
        required: ["tabId"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "close_tab",
      description: "Close a tab. If tabId is missing, close current active tab.",
      parameters: {
        type: "object",
        properties: {
          tabId: { type: "integer", description: "Tab id to close" }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "navigate_tab",
      description: "Navigate current tab (or specified tab) to a URL or search query.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "Destination URL or search query" },
          tabId: { type: "integer", description: "Optional tab id" }
        },
        required: ["url"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "go_back",
      description: "Go back in browser history for tab.",
      parameters: {
        type: "object",
        properties: {
          tabId: { type: "integer", description: "Optional tab id" }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "reload_tab",
      description: "Reload tab.",
      parameters: {
        type: "object",
        properties: {
          tabId: { type: "integer", description: "Optional tab id" }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_page_content",
      description: "Read current page content and metadata.",
      parameters: {
        type: "object",
        properties: {
          tabId: { type: "integer", description: "Optional tab id" },
          maxChars: { type: "integer", description: "Maximum text chars" }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "click_element",
      description: "Click an element by CSS selector or by visible text.",
      parameters: {
        type: "object",
        properties: {
          selector: { type: "string", description: "CSS selector" },
          text: { type: "string", description: "Fallback visible text to match" },
          index: { type: "integer", description: "Index when multiple matches" },
          tabId: { type: "integer", description: "Optional tab id" }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "type_text",
      description: "Type text into input/textarea/contenteditable by selector.",
      parameters: {
        type: "object",
        properties: {
          selector: { type: "string", description: "CSS selector for input" },
          text: { type: "string", description: "Text to type" },
          targetText: { type: "string", description: "Fallback target by element text" },
          index: { type: "integer", description: "Index when multiple matches" },
          pressEnter: { type: "boolean", description: "Press Enter after typing" },
          tabId: { type: "integer", description: "Optional tab id" }
        },
        required: ["text"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "vision_click",
      description: "Use screenshot vision grounding to click a target on the visible page.",
      parameters: {
        type: "object",
        properties: {
          instruction: {
            type: "string",
            description: "Describe what to click, for example: 'Click the Ask button'."
          },
          tabId: { type: "integer", description: "Optional tab id" }
        },
        required: ["instruction"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "vision_type",
      description: "Use screenshot vision grounding to focus an input area, then type text.",
      parameters: {
        type: "object",
        properties: {
          instruction: {
            type: "string",
            description: "Describe where to type, for example: 'the main search box'."
          },
          text: {
            type: "string",
            description: "Text to type into the target input area."
          },
          pressEnter: {
            type: "boolean",
            description: "Press Enter after typing if needed."
          },
          tabId: { type: "integer", description: "Optional tab id" }
        },
        required: ["instruction", "text"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "scroll_page",
      description: "Scroll up or down on page.",
      parameters: {
        type: "object",
        properties: {
          direction: { type: "string", enum: ["up", "down"] },
          amount: { type: "integer", description: "Pixels to scroll" },
          tabId: { type: "integer", description: "Optional tab id" }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "extract_links",
      description: "Extract visible links from page.",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "integer", description: "Max links to return" },
          tabId: { type: "integer", description: "Optional tab id" }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "find_text",
      description: "Find text in page and return count.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Text to search" },
          tabId: { type: "integer", description: "Optional tab id" }
        },
        required: ["query"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "capture_visible_tab",
      description: "Capture visible tab screenshot metadata.",
      parameters: {
        type: "object",
        properties: {}
      }
    }
  },
  {
    type: "function",
    function: {
      name: "wait",
      description: "Wait for a number of milliseconds.",
      parameters: {
        type: "object",
        properties: {
          ms: { type: "integer", description: "Milliseconds to wait" }
        }
      }
    }
  }
];

const conversationByTab = new Map();

chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.local.get("settings");
  if (!data.settings) {
    await chrome.storage.local.set({ settings: DEFAULT_SETTINGS });
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  conversationByTab.delete(tabId);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    switch (message?.type) {
      case "GET_SETTINGS_STATUS": {
        const settings = await getSettings();
        const usingProxy = settings.connectionMode === "proxy";
        const endpoint = usingProxy ? settings.proxyUrl : settings.baseUrl;
        const isConfigured = usingProxy ? Boolean(settings.proxyUrl) : Boolean(settings.apiKey);
        sendResponse({
          ok: true,
          connectionMode: settings.connectionMode,
          isConfigured,
          endpoint,
          model: settings.model,
          visionModel: settings.visionModel
        });
        return;
      }
      case "GET_CONVERSATION": {
        const tab = await getActiveTab();
        const tabKey = tab?.id || 0;
        const history = conversationByTab.get(tabKey) || [];
        const messages = history.filter((m) => m.role === "user" || m.role === "assistant").slice(-16);
        sendResponse({ ok: true, messages });
        return;
      }
      case "RESET_CHAT": {
        const tab = await getActiveTab();
        const tabKey = tab?.id || 0;
        conversationByTab.delete(tabKey);
        sendResponse({ ok: true });
        return;
      }
      case "CHAT": {
        const answer = await runAgent(message.prompt || "");
        sendResponse({ ok: true, answer });
        return;
      }
      default:
        sendResponse({ ok: false, error: "Unknown message type." });
    }
  })().catch((error) => {
    sendResponse({ ok: false, error: error.message || "Unhandled background error." });
  });

  return true;
});

function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(String(value), 10);
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, n));
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeJsonParse(value) {
  try {
    return JSON.parse(value || "{}");
  } catch {
    return {};
  }
}

const ALLOWED_NAV_PROTOCOLS = new Set(["http:", "https:", "file:"]);

function looksLikeDirectUrl(raw) {
  const value = String(raw || "").trim().toLowerCase();
  if (!value) {
    return false;
  }
  if (value.startsWith("//")) {
    return true;
  }
  if (value.startsWith("localhost")) {
    return true;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:\/|$)/.test(value)) {
    return true;
  }
  return value.includes(".") || value.includes("/") || value.includes(":");
}

function parseNavigationInput(urlOrQuery) {
  const raw = String(urlOrQuery || "").trim();
  if (!raw) {
    return { ok: false, error: "Missing url." };
  }

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (!ALLOWED_NAV_PROTOCOLS.has(parsed.protocol)) {
        return { ok: false, error: `Unsupported URL protocol: ${parsed.protocol}` };
      }
      return { ok: true, mode: "url", url: parsed.href };
    } catch {
      return { ok: false, error: "Invalid URL." };
    }
  }

  if (looksLikeDirectUrl(raw) && !/\s/.test(raw)) {
    const candidate = raw.startsWith("//") ? `https:${raw}` : `https://${raw}`;
    try {
      const parsed = new URL(candidate);
      return { ok: true, mode: "url", url: parsed.href };
    } catch {
      // fallback to search below
    }
  }

  return {
    ok: true,
    mode: "search",
    query: raw,
    url: `https://www.google.com/search?q=${encodeURIComponent(raw)}`
  };
}

function isRestrictedUrl(url) {
  const value = String(url || "");
  return RESTRICTED_PREFIXES.some((prefix) => value.startsWith(prefix));
}

function trimConversation(messages, maxNonSystem = 44) {
  const system = messages.find((m) => m.role === "system");
  const rest = messages.filter((m) => m.role !== "system");
  const trimmed = rest.slice(-maxNonSystem);
  return system ? [system, ...trimmed] : trimmed;
}

function messageContentToString(content) {
  if (typeof content === "string") {
    return content;
  }
  if (!Array.isArray(content)) {
    return "";
  }
  return content
    .map((part) => {
      if (typeof part === "string") {
        return part;
      }
      if (part && typeof part === "object" && typeof part.text === "string") {
        return part.text;
      }
      return "";
    })
    .join("\n")
    .trim();
}

function summarizeForUI(value, max = 320) {
  let text;
  if (typeof value === "string") {
    text = value;
  } else {
    try {
      text = JSON.stringify(value);
    } catch {
      text = String(value);
    }
  }

  if (text.length <= max) {
    return text;
  }
  return `${text.slice(0, max)}...`;
}

function emitToolEvent(tool, result) {
  try {
    chrome.runtime.sendMessage(
      {
        type: "AGENT_TOOL_EVENT",
        payload: {
          tool,
          result: summarizeForUI(result)
        }
      },
      () => {
        void chrome.runtime.lastError;
      }
    );
  } catch {
    // no-op
  }
}

function emitStepEvent(stepType, data) {
  try {
    chrome.runtime.sendMessage(
      {
        type: "AGENT_STEP_EVENT",
        payload: {
          stepType,
          timestamp: Date.now(),
          ...data
        }
      },
      () => {
        void chrome.runtime.lastError;
      }
    );
  } catch {
    // no-op
  }
}

async function getSettings() {
  const data = await chrome.storage.local.get("settings");
  const merged = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  const connectionMode = String(merged.connectionMode || DEFAULT_SETTINGS.connectionMode).trim();

  return {
    connectionMode: connectionMode === "direct" ? "direct" : "proxy",
    proxyUrl: String(merged.proxyUrl || DEFAULT_SETTINGS.proxyUrl).trim().replace(/\/$/, ""),
    proxyToken: String(merged.proxyToken || "").trim(),
    apiKey: String(merged.apiKey || "").trim(),
    baseUrl: String(merged.baseUrl || DEFAULT_SETTINGS.baseUrl).trim().replace(/\/$/, ""),
    model: String(merged.model || DEFAULT_SETTINGS.model).trim(),
    visionModel: String(merged.visionModel || merged.model || DEFAULT_SETTINGS.visionModel).trim(),
    maxSteps: clampInt(merged.maxSteps, 1, 12, DEFAULT_SETTINGS.maxSteps)
  };
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tabs[0] || null;
}

async function resolveTab(tabId) {
  if (Number.isInteger(tabId)) {
    try {
      return await chrome.tabs.get(tabId);
    } catch {
      // fallback to active tab
    }
  }
  return await getActiveTab();
}

async function focusTabWindow(tabId) {
  if (!Number.isInteger(tabId)) {
    return false;
  }

  try {
    const tab = await chrome.tabs.get(tabId);
    await chrome.tabs.update(tabId, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
    return true;
  } catch {
    return false;
  }
}

async function waitForTabComplete(tabId, timeoutMs = 7000) {
  if (!Number.isInteger(tabId)) {
    return false;
  }

  try {
    const current = await chrome.tabs.get(tabId);
    if (current.status === "complete") {
      return true;
    }
  } catch {
    return false;
  }

  return await new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(listener);
      resolve(value);
    };

    const listener = (updatedTabId, changeInfo) => {
      if (updatedTabId !== tabId) {
        return;
      }
      if (changeInfo.status === "complete") {
        finish(true);
      }
    };

    const timer = setTimeout(() => {
      finish(false);
    }, clampInt(timeoutMs, 300, 30000, 7000));

    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function sendMessageToContentScript(tabId, payload) {
  if (!Number.isInteger(tabId)) {
    return { ok: false, error: "Invalid tab id." };
  }

  const firstTry = await new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, payload, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false, error: "No response from content script." });
    });
  });

  if (firstTry.ok) {
    return firstTry;
  }

  if (!/Receiving end does not exist/i.test(firstTry.error || "")) {
    return firstTry;
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content-script.js"]
    });
  } catch (error) {
    return { ok: false, error: `Cannot inject content script: ${error.message}` };
  }

  const secondTry = await new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, payload, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false, error: "No response after script injection." });
    });
  });

  return secondTry;
}

async function callModel(payload, settings) {
  const usingProxy = settings.connectionMode === "proxy";
  const endpoint = usingProxy
    ? `${settings.proxyUrl}/api/chat/completions`
    : `${settings.baseUrl}/chat/completions`;

  if (usingProxy && !settings.proxyUrl) {
    throw new Error("Missing proxy URL. Open settings and set proxyUrl.");
  }

  if (!usingProxy && !settings.apiKey) {
    throw new Error("Missing API key. Open settings and set apiKey.");
  }

  const headers = {
    "Content-Type": "application/json"
  };

  if (usingProxy && settings.proxyToken) {
    headers.Authorization = `Bearer ${settings.proxyToken}`;
  }

  if (!usingProxy) {
    headers.Authorization = `Bearer ${settings.apiKey}`;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(payload)
  });

  const raw = await response.text();
  if (!response.ok) {
    throw new Error(`API ${response.status}: ${raw}`);
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("API returned invalid JSON.");
  }
}

async function callChatCompletion(messages, settings) {
  return await callModel(
    {
      model: settings.model,
      temperature: 0.2,
      messages,
      tools: TOOL_DEFINITIONS,
      tool_choice: "auto",
      parallel_tool_calls: false
    },
    settings
  );
}

function extractFirstJsonObject(text) {
  const raw = String(text || "").trim();
  const first = raw.indexOf("{");
  const last = raw.lastIndexOf("}");
  if (first >= 0 && last > first) {
    return raw.slice(first, last + 1);
  }
  return raw;
}

function toUnitRatio(value) {
  const raw = String(value ?? "").trim();
  if (!raw) {
    return null;
  }

  let n = Number.parseFloat(raw.replace(/%$/, ""));
  if (!Number.isFinite(n)) {
    return null;
  }

  if (raw.endsWith("%")) {
    n = n / 100;
  } else if (n > 1 && n <= 100) {
    n = n / 100;
  } else if (n > 100) {
    return null;
  }

  if (!Number.isFinite(n)) {
    return null;
  }

  return Math.max(0, Math.min(1, n));
}

function parseVisionPointResponse(text) {
  const raw = String(text || "").trim();
  const jsonCandidate = extractFirstJsonObject(raw);

  try {
    const parsed = JSON.parse(jsonCandidate);
    const xRatio = toUnitRatio(parsed?.xRatio ?? parsed?.x_ratio ?? parsed?.x);
    const yRatio = toUnitRatio(parsed?.yRatio ?? parsed?.y_ratio ?? parsed?.y);

    if (xRatio === null || yRatio === null) {
      return { ok: false, error: "Vision output missing valid x/y ratio.", raw };
    }

    return {
      ok: true,
      xRatio,
      yRatio,
      confidence: toUnitRatio(parsed?.confidence ?? "") ?? 0.5,
      target: String(parsed?.target || parsed?.element || "").trim(),
      raw
    };
  } catch {
    const xMatch = raw.match(/"?(xRatio|x_ratio|x)"?\s*[:=]\s*([0-9]+(?:\.[0-9]+)?%?)/i);
    const yMatch = raw.match(/"?(yRatio|y_ratio|y)"?\s*[:=]\s*([0-9]+(?:\.[0-9]+)?%?)/i);
    const xRatio = toUnitRatio(xMatch?.[2] || "");
    const yRatio = toUnitRatio(yMatch?.[2] || "");

    if (xRatio === null || yRatio === null) {
      return { ok: false, error: "Cannot parse vision coordinates.", raw };
    }

    return {
      ok: true,
      xRatio,
      yRatio,
      confidence: 0.5,
      target: "",
      raw
    };
  }
}

async function runVisionVerify(settings, imageDataUrl, instruction, clickedDesc, viewport) {
  const visionModel = String(settings.visionModel || settings.model || "").trim();
  if (!visionModel) {
    throw new Error("Missing vision model for verification.");
  }

  const promptText = [
    `Original task: ${instruction}`,
    `The AI clicked on element described as: "${clickedDesc}"`,
    `Viewport size (CSS px): ${viewport.viewportWidth} x ${viewport.viewportHeight}.`,
    "Look at the screenshot taken AFTER the click.",
    "Did the click land on the correct target described in the task?",
    "Return ONLY JSON with this exact shape:",
    '{"hit":true,"confidence":0.0,"reason":"short explanation"}',
    'If hit is false, also include "xRatio" and "yRatio" (0-1) for where the correct target actually is.',
    "Rules:",
    "- hit: boolean, true if the click was correct, false if it missed.",
    "- confidence: 0-1 how confident you are.",
    "- If the page changed (navigated, modal opened) as a result of the click, that means hit is true."
  ].join("\n");

  const completion = await callModel(
    {
      model: visionModel,
      temperature: 0,
      messages: [
        {
          role: "system",
          content: "You are a precise visual verification model for web UI automation. Output strict JSON only."
        },
        {
          role: "user",
          content: [
            { type: "text", text: promptText },
            { type: "image_url", image_url: { url: imageDataUrl } }
          ]
        }
      ]
    },
    settings
  );

  const assistantMessage = completion?.choices?.[0]?.message;
  if (!assistantMessage) {
    return { hit: true, confidence: 0.3, reason: "No verification response, assuming hit." };
  }

  const raw = messageContentToString(assistantMessage.content);
  const jsonCandidate = extractFirstJsonObject(raw);

  try {
    const parsed = JSON.parse(jsonCandidate);
    const result = {
      hit: parsed.hit !== false,
      confidence: toUnitRatio(parsed.confidence ?? "") ?? 0.5,
      reason: String(parsed.reason || "").trim()
    };

    if (!result.hit) {
      const xRatio = toUnitRatio(parsed.xRatio ?? parsed.x_ratio ?? parsed.x);
      const yRatio = toUnitRatio(parsed.yRatio ?? parsed.y_ratio ?? parsed.y);
      if (xRatio !== null && yRatio !== null) {
        result.xRatio = xRatio;
        result.yRatio = yRatio;
      }
    }

    return result;
  } catch {
    return { hit: true, confidence: 0.3, reason: "Cannot parse verification, assuming hit." };
  }
}

async function runVisionLocator(settings, imageDataUrl, instruction, viewport) {
  const visionModel = String(settings.visionModel || settings.model || "").trim();
  if (!visionModel) {
    throw new Error("Missing vision model in settings.");
  }

  const promptText = [
    `Task: ${instruction}`,
    `Viewport size (CSS px): ${viewport.viewportWidth} x ${viewport.viewportHeight}.`,
    "Return ONLY JSON with this exact shape:",
    '{"xRatio":0.0,"yRatio":0.0,"confidence":0.0,"target":"short description"}',
    "Rules:",
    "- xRatio and yRatio must be between 0 and 1.",
    "- Coordinates should point to the center of the target element.",
    "- If unsure, still return best guess with lower confidence."
  ].join("\n");

  const completion = await callModel(
    {
      model: visionModel,
      temperature: 0,
      messages: [
        {
          role: "system",
          content: "You are a precise visual grounding model for web UI automation. Output strict JSON only."
        },
        {
          role: "user",
          content: [
            { type: "text", text: promptText },
            { type: "image_url", image_url: { url: imageDataUrl } }
          ]
        }
      ]
    },
    settings
  );

  const assistantMessage = completion?.choices?.[0]?.message;
  if (!assistantMessage) {
    throw new Error("Vision model returned no assistant message.");
  }

  const raw = messageContentToString(assistantMessage.content);
  const parsed = parseVisionPointResponse(raw);
  if (!parsed.ok) {
    throw new Error(`Vision parse failed: ${parsed.error}`);
  }

  return {
    ok: true,
    visionModel,
    ...parsed
  };
}

async function runAgent(prompt) {
  const userPrompt = String(prompt || "").trim();
  if (!userPrompt) {
    throw new Error("Prompt is empty.");
  }

  const settings = await getSettings();
  const activeTab = await getActiveTab();
  const tabKey = activeTab?.id || 0;

  let conversation = conversationByTab.get(tabKey);
  if (!conversation || conversation.length === 0) {
    conversation = [
      {
        role: "system",
        content: SYSTEM_PROMPT
      }
    ];
  }

  conversation.push({ role: "user", content: userPrompt });

  const maxSteps = settings.maxSteps;

  for (let step = 0; step < maxSteps; step += 1) {
    emitStepEvent("thinking", { step: step + 1, maxSteps });

    const completion = await callChatCompletion(conversation, settings);
    const assistantMessage = completion?.choices?.[0]?.message;
    if (!assistantMessage) {
      throw new Error("Model returned no assistant message.");
    }

    const toolCalls = Array.isArray(assistantMessage.tool_calls) ? assistantMessage.tool_calls : [];
    if (toolCalls.length > 0) {
      conversation.push({
        role: "assistant",
        content: messageContentToString(assistantMessage.content),
        tool_calls: toolCalls
      });

      for (const toolCall of toolCalls) {
        const toolName = toolCall?.function?.name || "";
        const args = safeJsonParse(toolCall?.function?.arguments);
        const currentTab = await getActiveTab();

        emitStepEvent("tool_call", {
          step: step + 1,
          tool: toolName,
          args: summarizeForUI(args, 200)
        });

        const result = await executeTool(toolName, args, currentTab?.id);

        conversation.push({
          role: "tool",
          tool_call_id: toolCall.id,
          name: toolName,
          content: JSON.stringify(result)
        });

        emitStepEvent("tool_result", {
          step: step + 1,
          tool: toolName,
          ok: result?.ok ?? false,
          summary: summarizeForUI(result, 200)
        });

        emitToolEvent(toolName, result);
      }

      conversation = trimConversation(conversation, 44);
      continue;
    }

    const finalText = messageContentToString(assistantMessage.content) || "Done.";
    conversation.push({ role: "assistant", content: finalText });
    conversationByTab.set(tabKey, trimConversation(conversation, 44));

    emitStepEvent("answer", { step: step + 1, text: summarizeForUI(finalText, 300) });
    return finalText;
  }

  const fallback = "Reached max tool steps. Please refine your request.";
  conversation.push({ role: "assistant", content: fallback });
  conversationByTab.set(tabKey, trimConversation(conversation, 44));
  return fallback;
}

async function executeTool(name, args, defaultTabId) {
  try {
    switch (name) {
      case "list_tabs":
        return await toolListTabs();
      case "open_tab":
        return await toolOpenTab(args);
      case "switch_tab":
        return await toolSwitchTab(args);
      case "close_tab":
        return await toolCloseTab(args, defaultTabId);
      case "navigate_tab":
        return await toolNavigateTab(args, defaultTabId);
      case "go_back":
        return await toolGoBack(args, defaultTabId);
      case "reload_tab":
        return await toolReloadTab(args, defaultTabId);
      case "get_page_content":
        return await toolGetPageContent(args, defaultTabId);
      case "click_element":
        return await toolClickElement(args, defaultTabId);
      case "type_text":
        return await toolTypeText(args, defaultTabId);
      case "vision_click":
        return await toolVisionClick(args, defaultTabId);
      case "vision_type":
        return await toolVisionType(args, defaultTabId);
      case "scroll_page":
        return await toolScrollPage(args, defaultTabId);
      case "extract_links":
        return await toolExtractLinks(args, defaultTabId);
      case "find_text":
        return await toolFindText(args, defaultTabId);
      case "capture_visible_tab":
        return await toolCaptureVisibleTab();
      case "wait":
        return await toolWait(args);
      default:
        return { ok: false, error: `Unknown tool: ${name}` };
    }
  } catch (error) {
    return { ok: false, error: error.message || `Tool ${name} failed.` };
  }
}

async function toolListTabs() {
  const tabs = await chrome.tabs.query({});
  return {
    ok: true,
    count: tabs.length,
    tabs: tabs.slice(0, 30).map((tab) => ({
      id: tab.id,
      title: tab.title || "",
      url: tab.url || "",
      active: Boolean(tab.active),
      windowId: tab.windowId
    }))
  };
}

async function toolOpenTab(args) {
  const navigation = parseNavigationInput(args?.url);
  if (!navigation.ok) {
    return navigation;
  }

  if (isRestrictedUrl(navigation.url)) {
    return { ok: false, error: "Cannot open restricted browser pages." };
  }

  const active = args?.active !== false;
  const tab = await chrome.tabs.create({ url: navigation.url, active });
  const loaded = await waitForTabComplete(tab.id, 7000);

  return {
    ok: true,
    tabId: tab.id,
    active,
    url: navigation.url,
    resolvedAs: navigation.mode,
    query: navigation.mode === "search" ? navigation.query : "",
    loaded
  };
}

async function toolSwitchTab(args) {
  const tabId = Number.parseInt(String(args?.tabId), 10);
  if (!Number.isFinite(tabId)) {
    return { ok: false, error: "Invalid tabId." };
  }

  const focused = await focusTabWindow(tabId);
  if (!focused) {
    return { ok: false, error: "Cannot focus target tab." };
  }

  const tab = await chrome.tabs.get(tabId);

  return {
    ok: true,
    tabId,
    title: tab.title || "",
    url: tab.url || ""
  };
}

async function toolCloseTab(args, defaultTabId) {
  const requestedId = Number.parseInt(String(args?.tabId), 10);
  const tabId = Number.isFinite(requestedId) ? requestedId : defaultTabId;

  if (!Number.isInteger(tabId)) {
    return { ok: false, error: "No tabId to close." };
  }

  await chrome.tabs.remove(tabId);
  return { ok: true, closedTabId: tabId };
}

async function toolNavigateTab(args, defaultTabId) {
  const navigation = parseNavigationInput(args?.url);
  if (!navigation.ok) {
    return navigation;
  }

  const target = await resolveTab(Number.isInteger(args?.tabId) ? args.tabId : defaultTabId);
  if (!target?.id) {
    return { ok: false, error: "No target tab." };
  }

  if (isRestrictedUrl(navigation.url)) {
    return { ok: false, error: "Cannot navigate to restricted browser pages." };
  }

  await chrome.tabs.update(target.id, { url: navigation.url });
  const loaded = await waitForTabComplete(target.id, 7000);

  return {
    ok: true,
    tabId: target.id,
    url: navigation.url,
    resolvedAs: navigation.mode,
    query: navigation.mode === "search" ? navigation.query : "",
    loaded
  };
}

async function toolGoBack(args, defaultTabId) {
  const target = await resolveTab(Number.isInteger(args?.tabId) ? args.tabId : defaultTabId);
  if (!target?.id) {
    return { ok: false, error: "No target tab." };
  }

  if (isRestrictedUrl(target.url || "")) {
    return { ok: false, error: "Cannot run go_back on restricted page." };
  }

  await chrome.scripting.executeScript({
    target: { tabId: target.id },
    func: () => {
      history.back();
    }
  });

  return { ok: true, tabId: target.id };
}

async function toolReloadTab(args, defaultTabId) {
  const target = await resolveTab(Number.isInteger(args?.tabId) ? args.tabId : defaultTabId);
  if (!target?.id) {
    return { ok: false, error: "No target tab." };
  }

  await chrome.tabs.reload(target.id);
  return { ok: true, tabId: target.id };
}

async function withPageTab(args, defaultTabId) {
  const target = await resolveTab(Number.isInteger(args?.tabId) ? args.tabId : defaultTabId);
  if (!target?.id) {
    return { ok: false, error: "No target tab." };
  }
  if (isRestrictedUrl(target.url || "")) {
    return { ok: false, error: "Cannot access restricted Chrome page." };
  }
  return { ok: true, tab: target };
}

async function toolGetPageContent(args, defaultTabId) {
  const resolved = await withPageTab(args, defaultTabId);
  if (!resolved.ok) {
    return resolved;
  }

  return await sendMessageToContentScript(resolved.tab.id, {
    type: "GET_PAGE_CONTENT",
    maxChars: clampInt(args?.maxChars, 1000, 50000, 12000)
  });
}

async function toolClickElement(args, defaultTabId) {
  const resolved = await withPageTab(args, defaultTabId);
  if (!resolved.ok) {
    return resolved;
  }

  return await sendMessageToContentScript(resolved.tab.id, {
    type: "CLICK_ELEMENT",
    selector: typeof args?.selector === "string" ? args.selector : "",
    text: typeof args?.text === "string" ? args.text : "",
    index: clampInt(args?.index, 0, 50, 0)
  });
}

async function toolTypeText(args, defaultTabId) {
  const resolved = await withPageTab(args, defaultTabId);
  if (!resolved.ok) {
    return resolved;
  }

  return await sendMessageToContentScript(resolved.tab.id, {
    type: "TYPE_TEXT",
    selector: typeof args?.selector === "string" ? args.selector : "",
    targetText: typeof args?.targetText === "string" ? args.targetText : "",
    text: typeof args?.text === "string" ? args.text : "",
    pressEnter: Boolean(args?.pressEnter),
    index: clampInt(args?.index, 0, 50, 0)
  });
}

async function toolVisionClick(args, defaultTabId) {
  const instruction = String(args?.instruction || "").trim();
  if (!instruction) {
    return { ok: false, error: "Missing instruction for vision_click." };
  }

  const resolved = await withPageTab(args, defaultTabId);
  if (!resolved.ok) {
    return resolved;
  }

  const focused = await focusTabWindow(resolved.tab.id);
  if (!focused) {
    return { ok: false, error: "Cannot focus target tab for vision click." };
  }

  const settings = await getSettings();
  const MAX_ATTEMPTS = 2;
  const attempts = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    await waitForTabComplete(resolved.tab.id, 3500);
    await delay(120);

    const viewport = await sendMessageToContentScript(resolved.tab.id, {
      type: "GET_VIEWPORT_INFO"
    });

    if (!viewport?.ok) {
      return {
        ok: false,
        error: viewport?.error || "Cannot read viewport info.",
        attempts
      };
    }

    const viewportWidth = clampInt(viewport.viewportWidth, 1, 10000, 1);
    const viewportHeight = clampInt(viewport.viewportHeight, 1, 10000, 1);

    const imageDataUrl = await chrome.tabs.captureVisibleTab(resolved.tab.windowId, {
      format: "jpeg",
      quality: 65
    });

    let vision;
    try {
      vision = await runVisionLocator(settings, imageDataUrl, instruction, viewport);
    } catch (error) {
      attempts.push({ attempt, error: `Vision locate failed: ${error.message}` });
      if (attempt < MAX_ATTEMPTS) {
        emitToolEvent("vision_click", { retry: true, attempt, reason: error.message });
        continue;
      }
      return { ok: false, error: `Vision locate failed after ${attempt} attempts.`, attempts };
    }

    const x = clampInt(
      Math.round(vision.xRatio * viewportWidth),
      0,
      Math.max(0, viewportWidth - 1),
      Math.floor(viewportWidth / 2)
    );

    const y = clampInt(
      Math.round(vision.yRatio * viewportHeight),
      0,
      Math.max(0, viewportHeight - 1),
      Math.floor(viewportHeight / 2)
    );

    const clickResult = await sendMessageToContentScript(resolved.tab.id, {
      type: "CLICK_AT",
      x,
      y
    });

    if (!clickResult?.ok) {
      attempts.push({ attempt, x, y, error: clickResult?.error || "Click failed." });
      if (attempt < MAX_ATTEMPTS) {
        emitToolEvent("vision_click", { retry: true, attempt, reason: "Click at coordinates failed" });
        continue;
      }
      return { ok: false, error: "Click at vision coordinates failed.", x, y, attempts };
    }

    const attemptInfo = {
      attempt,
      x,
      y,
      clicked: clickResult.clicked,
      confidence: vision.confidence,
      target: vision.target
    };

    // --- Auto-retry verification (only on attempt 1 if confidence is moderate) ---
    if (attempt < MAX_ATTEMPTS) {
      await delay(350);

      // Quick local check: did we click something interactive?
      const descAt = await sendMessageToContentScript(resolved.tab.id, {
        type: "DESCRIBE_AT",
        x,
        y
      });

      const clickedInteractive = descAt?.ok && descAt.isInteractive;
      const highConfidence = vision.confidence >= 0.8;

      // If confidence is high AND we hit an interactive element, skip verification
      if (highConfidence && clickedInteractive) {
        attemptInfo.verified = "skipped-high-confidence";
        attempts.push(attemptInfo);
        return buildVisionClickResult(instruction, x, y, clickResult, vision, viewportWidth, viewportHeight, viewport, attempts);
      }

      // Take a post-click screenshot and verify with vision
      try {
        const postImage = await chrome.tabs.captureVisibleTab(resolved.tab.windowId, {
          format: "jpeg",
          quality: 65
        });

        const verify = await runVisionVerify(
          settings,
          postImage,
          instruction,
          clickResult.clicked || "",
          viewport
        );

        attemptInfo.verification = verify;

        if (verify.hit) {
          attemptInfo.verified = "hit";
          attempts.push(attemptInfo);
          return buildVisionClickResult(instruction, x, y, clickResult, vision, viewportWidth, viewportHeight, viewport, attempts);
        }

        // Miss detected — retry
        attemptInfo.verified = "miss";
        attempts.push(attemptInfo);
        emitToolEvent("vision_click", {
          retry: true,
          attempt,
          reason: verify.reason || "Verification says click missed target",
          retryCoords: verify.xRatio !== undefined ? { xRatio: verify.xRatio, yRatio: verify.yRatio } : null
        });

        // If verify gave us corrected coordinates, use them for the retry click directly
        if (verify.xRatio !== undefined && verify.yRatio !== undefined) {
          const retryX = clampInt(Math.round(verify.xRatio * viewportWidth), 0, Math.max(0, viewportWidth - 1), Math.floor(viewportWidth / 2));
          const retryY = clampInt(Math.round(verify.yRatio * viewportHeight), 0, Math.max(0, viewportHeight - 1), Math.floor(viewportHeight / 2));

          const retryClick = await sendMessageToContentScript(resolved.tab.id, {
            type: "CLICK_AT",
            x: retryX,
            y: retryY
          });

          const retryInfo = {
            attempt: attempt + 1,
            x: retryX,
            y: retryY,
            clicked: retryClick?.clicked || "",
            confidence: verify.confidence,
            source: "verify-corrected-coords",
            verified: retryClick?.ok ? "corrected" : "failed"
          };
          attempts.push(retryInfo);

          return buildVisionClickResult(
            instruction, retryX, retryY,
            retryClick?.ok ? retryClick : clickResult,
            { ...vision, confidence: verify.confidence },
            viewportWidth, viewportHeight, viewport, attempts
          );
        }

        // No corrected coords — fall through to loop for full re-screenshot round
        continue;
      } catch {
        // Verification failed, still return the result from attempt 1
        attemptInfo.verified = "verify-error";
        attempts.push(attemptInfo);
        return buildVisionClickResult(instruction, x, y, clickResult, vision, viewportWidth, viewportHeight, viewport, attempts);
      }
    }

    // Last attempt, no more retries
    attemptInfo.verified = "final-attempt";
    attempts.push(attemptInfo);
    return buildVisionClickResult(instruction, x, y, clickResult, vision, viewportWidth, viewportHeight, viewport, attempts);
  }

  return { ok: false, error: "vision_click exhausted all attempts.", attempts };
}

function buildVisionClickResult(instruction, x, y, clickResult, vision, viewportWidth, viewportHeight, viewport, attempts) {
  return {
    ok: clickResult?.ok ?? true,
    instruction,
    x,
    y,
    clicked: clickResult?.clicked || "",
    confidence: vision.confidence,
    target: vision.target,
    visionModel: vision.visionModel,
    attempts: attempts.length,
    attemptDetails: attempts,
    viewport: {
      width: viewportWidth,
      height: viewportHeight,
      dpr: Number(viewport.devicePixelRatio || 1)
    }
  };
}

async function toolVisionType(args, defaultTabId) {
  const instruction = String(args?.instruction || "").trim();
  if (!instruction) {
    return { ok: false, error: "Missing instruction for vision_type." };
  }

  const text = typeof args?.text === "string" ? args.text : "";

  const resolved = await withPageTab(args, defaultTabId);
  if (!resolved.ok) {
    return resolved;
  }

  const focused = await focusTabWindow(resolved.tab.id);
  if (!focused) {
    return { ok: false, error: "Cannot focus target tab for vision type." };
  }

  const settings = await getSettings();
  const MAX_ATTEMPTS = 2;
  const attempts = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    await waitForTabComplete(resolved.tab.id, 3500);
    await delay(120);

    const viewport = await sendMessageToContentScript(resolved.tab.id, {
      type: "GET_VIEWPORT_INFO"
    });

    if (!viewport?.ok) {
      return {
        ok: false,
        error: viewport?.error || "Cannot read viewport info.",
        attempts
      };
    }

    const viewportWidth = clampInt(viewport.viewportWidth, 1, 10000, 1);
    const viewportHeight = clampInt(viewport.viewportHeight, 1, 10000, 1);

    const imageDataUrl = await chrome.tabs.captureVisibleTab(resolved.tab.windowId, {
      format: "jpeg",
      quality: 65
    });

    let vision;
    try {
      vision = await runVisionLocator(
        settings,
        imageDataUrl,
        `Find where to type text for this target: ${instruction}`,
        viewport
      );
    } catch (error) {
      attempts.push({ attempt, error: `Vision locate failed: ${error.message}` });
      if (attempt < MAX_ATTEMPTS) {
        emitToolEvent("vision_type", { retry: true, attempt, reason: error.message });
        continue;
      }
      return { ok: false, error: `Vision locate failed after ${attempt} attempts.`, attempts };
    }

    const x = clampInt(
      Math.round(vision.xRatio * viewportWidth),
      0,
      Math.max(0, viewportWidth - 1),
      Math.floor(viewportWidth / 2)
    );

    const y = clampInt(
      Math.round(vision.yRatio * viewportHeight),
      0,
      Math.max(0, viewportHeight - 1),
      Math.floor(viewportHeight / 2)
    );

    // Click to focus the input area
    const clickResult = await sendMessageToContentScript(resolved.tab.id, {
      type: "CLICK_AT",
      x,
      y
    });

    if (!clickResult?.ok) {
      attempts.push({ attempt, x, y, error: clickResult?.error || "Click failed." });
      if (attempt < MAX_ATTEMPTS) {
        emitToolEvent("vision_type", { retry: true, attempt, reason: "Cannot focus target for typing" });
        continue;
      }
      return { ok: false, error: "Cannot focus vision target for typing.", x, y, attempts };
    }

    await delay(120);

    // Type the text
    const typeResult = await sendMessageToContentScript(resolved.tab.id, {
      type: "TYPE_FOCUSED",
      text,
      preferX: x,
      preferY: y,
      pressEnter: Boolean(args?.pressEnter)
    });

    const attemptInfo = {
      attempt,
      x,
      y,
      clicked: clickResult.clicked,
      typed: typeResult?.ok || false,
      typedInto: typeResult?.typedInto || "",
      confidence: vision.confidence,
      target: vision.target
    };

    if (!typeResult?.ok) {
      attemptInfo.error = typeResult?.error || "Typing failed.";
      attempts.push(attemptInfo);
      if (attempt < MAX_ATTEMPTS) {
        emitToolEvent("vision_type", { retry: true, attempt, reason: "Typing failed, retrying" });
        continue;
      }
      return { ok: false, error: "Typing on focused field failed.", x, y, attempts };
    }

    // --- Auto-retry verification (only on attempt 1) ---
    if (attempt < MAX_ATTEMPTS) {
      // Quick local check: did we type into an input?
      const descAt = await sendMessageToContentScript(resolved.tab.id, {
        type: "DESCRIBE_AT",
        x,
        y
      });

      const typedIntoInput = descAt?.ok && descAt.isInput;
      const highConfidence = vision.confidence >= 0.8;

      if (highConfidence && typedIntoInput) {
        attemptInfo.verified = "skipped-high-confidence";
        attempts.push(attemptInfo);
        return buildVisionTypeResult(instruction, text, args, x, y, clickResult, typeResult, vision, viewportWidth, viewportHeight, viewport, attempts);
      }

      // Take a post-type screenshot and verify
      try {
        await delay(250);
        const postImage = await chrome.tabs.captureVisibleTab(resolved.tab.windowId, {
          format: "jpeg",
          quality: 65
        });

        const verify = await runVisionVerify(
          settings,
          postImage,
          `Type text into: ${instruction}`,
          typeResult.typedInto || clickResult.clicked || "",
          viewport
        );

        attemptInfo.verification = verify;

        if (verify.hit) {
          attemptInfo.verified = "hit";
          attempts.push(attemptInfo);
          return buildVisionTypeResult(instruction, text, args, x, y, clickResult, typeResult, vision, viewportWidth, viewportHeight, viewport, attempts);
        }

        // Miss detected — retry
        attemptInfo.verified = "miss";
        attempts.push(attemptInfo);
        emitToolEvent("vision_type", {
          retry: true,
          attempt,
          reason: verify.reason || "Verification says type target was wrong"
        });

        // If verify gave corrected coordinates, use them directly
        if (verify.xRatio !== undefined && verify.yRatio !== undefined) {
          const retryX = clampInt(Math.round(verify.xRatio * viewportWidth), 0, Math.max(0, viewportWidth - 1), Math.floor(viewportWidth / 2));
          const retryY = clampInt(Math.round(verify.yRatio * viewportHeight), 0, Math.max(0, viewportHeight - 1), Math.floor(viewportHeight / 2));

          const retryClick = await sendMessageToContentScript(resolved.tab.id, {
            type: "CLICK_AT",
            x: retryX,
            y: retryY
          });

          await delay(120);

          const retryType = await sendMessageToContentScript(resolved.tab.id, {
            type: "TYPE_FOCUSED",
            text,
            preferX: retryX,
            preferY: retryY,
            pressEnter: Boolean(args?.pressEnter)
          });

          const retryInfo = {
            attempt: attempt + 1,
            x: retryX,
            y: retryY,
            clicked: retryClick?.clicked || "",
            typed: retryType?.ok || false,
            typedInto: retryType?.typedInto || "",
            confidence: verify.confidence,
            source: "verify-corrected-coords",
            verified: retryType?.ok ? "corrected" : "failed"
          };
          attempts.push(retryInfo);

          return buildVisionTypeResult(
            instruction, text, args, retryX, retryY,
            retryClick?.ok ? retryClick : clickResult,
            retryType?.ok ? retryType : typeResult,
            { ...vision, confidence: verify.confidence },
            viewportWidth, viewportHeight, viewport, attempts
          );
        }

        // No corrected coords — fall through to loop for full re-screenshot
        continue;
      } catch {
        attemptInfo.verified = "verify-error";
        attempts.push(attemptInfo);
        return buildVisionTypeResult(instruction, text, args, x, y, clickResult, typeResult, vision, viewportWidth, viewportHeight, viewport, attempts);
      }
    }

    // Last attempt
    attemptInfo.verified = "final-attempt";
    attempts.push(attemptInfo);
    return buildVisionTypeResult(instruction, text, args, x, y, clickResult, typeResult, vision, viewportWidth, viewportHeight, viewport, attempts);
  }

  return { ok: false, error: "vision_type exhausted all attempts.", attempts };
}

function buildVisionTypeResult(instruction, text, args, x, y, clickResult, typeResult, vision, viewportWidth, viewportHeight, viewport, attempts) {
  return {
    ok: typeResult?.ok ?? true,
    instruction,
    typedTextLength: text.length,
    pressEnter: Boolean(args?.pressEnter),
    x,
    y,
    clicked: clickResult?.clicked || "",
    typedInto: typeResult?.typedInto || "",
    confidence: vision.confidence,
    target: vision.target,
    visionModel: vision.visionModel,
    attempts: attempts.length,
    attemptDetails: attempts,
    viewport: {
      width: viewportWidth,
      height: viewportHeight,
      dpr: Number(viewport.devicePixelRatio || 1)
    }
  };
}

async function toolScrollPage(args, defaultTabId) {
  const resolved = await withPageTab(args, defaultTabId);
  if (!resolved.ok) {
    return resolved;
  }

  const direction = String(args?.direction || "down").toLowerCase() === "up" ? "up" : "down";

  return await sendMessageToContentScript(resolved.tab.id, {
    type: "SCROLL_PAGE",
    direction,
    amount: clampInt(args?.amount, 100, 5000, 900)
  });
}

async function toolExtractLinks(args, defaultTabId) {
  const resolved = await withPageTab(args, defaultTabId);
  if (!resolved.ok) {
    return resolved;
  }

  return await sendMessageToContentScript(resolved.tab.id, {
    type: "EXTRACT_LINKS",
    limit: clampInt(args?.limit, 1, 100, 20)
  });
}

async function toolFindText(args, defaultTabId) {
  const resolved = await withPageTab(args, defaultTabId);
  if (!resolved.ok) {
    return resolved;
  }

  return await sendMessageToContentScript(resolved.tab.id, {
    type: "FIND_TEXT",
    query: String(args?.query || "")
  });
}

async function toolCaptureVisibleTab() {
  const tab = await getActiveTab();
  if (!tab) {
    return { ok: false, error: "No active tab." };
  }

  const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
  return {
    ok: true,
    tabId: tab.id,
    mimeType: "image/png",
    dataUrlPreview: dataUrl.slice(0, 80),
    dataUrlLength: dataUrl.length,
    note: "Full image omitted from model context to avoid large token usage."
  };
}

async function toolWait(args) {
  const ms = clampInt(args?.ms, 0, 30000, 500);
  await delay(ms);
  return { ok: true, waitedMs: ms };
}
