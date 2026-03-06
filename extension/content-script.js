(function () {
  if (window.__codexChromeControllerLoaded) {
    return;
  }
  window.__codexChromeControllerLoaded = true;

  function clampInt(value, min, max, fallback) {
    const n = Number.parseInt(String(value), 10);
    if (!Number.isFinite(n)) {
      return fallback;
    }
    return Math.max(min, Math.min(max, n));
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function normText(value) {
    return String(value || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function safeText(value, max = 3000) {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    if (text.length <= max) {
      return text;
    }
    return `${text.slice(0, max)}...`;
  }

  function isVisible(element) {
    if (!(element instanceof Element)) {
      return false;
    }
    const style = window.getComputedStyle(element);
    if (style.visibility === "hidden" || style.display === "none") {
      return false;
    }
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function describeElement(element) {
    if (!element) {
      return "";
    }
    const tag = element.tagName ? element.tagName.toLowerCase() : "node";
    const id = element.id ? `#${element.id}` : "";
    const cls = element.className && typeof element.className === "string"
      ? `.${element.className.trim().split(/\s+/).slice(0, 2).join(".")}`
      : "";
    const text = safeText(element.innerText || element.value || "", 80);
    return `${tag}${id}${cls}${text ? ` -> ${text}` : ""}`;
  }

  function queryAllSafe(selector) {
    if (!selector) {
      return [];
    }
    try {
      return Array.from(document.querySelectorAll(selector));
    } catch {
      return [];
    }
  }

  function findByText(text, selector = "*") {
    const wanted = normText(text);
    if (!wanted) {
      return [];
    }
    const nodes = queryAllSafe(selector);
    return nodes.filter((node) => {
      if (!isVisible(node)) {
        return false;
      }
      const candidate = normText(node.innerText || node.value || node.getAttribute("aria-label") || "");
      return candidate.includes(wanted);
    });
  }

  function pickElement({ selector, text, index, fallbackSelector }) {
    const idx = clampInt(index, 0, 50, 0);

    let matches = [];
    if (selector) {
      matches = queryAllSafe(selector);
    }

    if (matches.length === 0 && text) {
      matches = findByText(text, fallbackSelector || "*");
    }

    if (matches.length === 0 && fallbackSelector) {
      matches = queryAllSafe(fallbackSelector);
    }

    const visible = matches.filter(isVisible);
    if (visible.length > 0) {
      return visible[idx] || visible[0];
    }
    return matches[idx] || matches[0] || null;
  }

  function setNativeValue(input, value) {
    const prototype = Object.getPrototypeOf(input);
    const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
    if (descriptor && typeof descriptor.set === "function") {
      descriptor.set.call(input, value);
    } else {
      input.value = value;
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function submitWithEnter(target) {
    const eventInit = { key: "Enter", code: "Enter", which: 13, keyCode: 13, bubbles: true };
    target.dispatchEvent(new KeyboardEvent("keydown", eventInit));
    target.dispatchEvent(new KeyboardEvent("keypress", eventInit));
    target.dispatchEvent(new KeyboardEvent("keyup", eventInit));
    if (target.form && typeof target.form.requestSubmit === "function") {
      target.form.requestSubmit();
    }
  }

  function typeIntoElement(target, text, pressEnter) {
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      setNativeValue(target, text);
    } else if (target && target.isContentEditable) {
      target.textContent = text;
      target.dispatchEvent(new Event("input", { bubbles: true }));
      target.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      return { ok: false, error: "Target is not a text input." };
    }

    if (pressEnter) {
      submitWithEnter(target);
    }

    return {
      ok: true,
      typedInto: describeElement(target),
      chars: text.length,
      pressEnter: Boolean(pressEnter)
    };
  }

  function isTextEntryTarget(node) {
    if (!node || !(node instanceof Element)) {
      return false;
    }

    if (node instanceof HTMLTextAreaElement) {
      return true;
    }

    if (node instanceof HTMLInputElement) {
      const type = String(node.type || "text").toLowerCase();
      return !["hidden", "checkbox", "radio", "button", "submit", "reset", "file"].includes(type);
    }

    return Boolean(node.isContentEditable);
  }

  function showClickMarker(x, y, label = "") {
    const marker = document.createElement("div");
    marker.style.position = "fixed";
    marker.style.left = `${x - 12}px`;
    marker.style.top = `${y - 12}px`;
    marker.style.width = "24px";
    marker.style.height = "24px";
    marker.style.border = "2px solid #ff4d4f";
    marker.style.borderRadius = "50%";
    marker.style.background = "rgba(255, 77, 79, 0.18)";
    marker.style.boxShadow = "0 0 0 5px rgba(255, 77, 79, 0.2)";
    marker.style.zIndex = "2147483647";
    marker.style.pointerEvents = "none";
    marker.style.transition = "opacity 180ms ease";

    if (label) {
      const badge = document.createElement("div");
      badge.textContent = label;
      badge.style.position = "fixed";
      badge.style.left = `${x + 14}px`;
      badge.style.top = `${y - 8}px`;
      badge.style.padding = "2px 6px";
      badge.style.borderRadius = "999px";
      badge.style.font = "11px/1.2 Segoe UI, sans-serif";
      badge.style.background = "#ff4d4f";
      badge.style.color = "#fff";
      badge.style.zIndex = "2147483647";
      badge.style.pointerEvents = "none";
      marker.dataset.badgeId = `cc-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      badge.id = marker.dataset.badgeId;
      document.documentElement.appendChild(badge);
    }

    document.documentElement.appendChild(marker);
    setTimeout(() => {
      marker.style.opacity = "0";
      const badgeId = marker.dataset.badgeId || "";
      const badge = badgeId ? document.getElementById(badgeId) : null;
      if (badge) {
        badge.style.opacity = "0";
      }
      setTimeout(() => {
        marker.remove();
        if (badge) {
          badge.remove();
        }
      }, 220);
    }, 600);
  }

  async function getPageContent(args) {
    const maxChars = clampInt(args?.maxChars, 1000, 50000, 12000);
    const selectedText = safeText(window.getSelection()?.toString() || "", 2000);

    const headings = Array.from(document.querySelectorAll("h1,h2,h3"))
      .map((node) => safeText(node.textContent || "", 160))
      .filter(Boolean)
      .slice(0, 30);

    const bodyTextRaw = document.body ? document.body.innerText || "" : "";
    const bodyText = bodyTextRaw.replace(/\s+\n/g, "\n").trim().slice(0, maxChars);

    return {
      ok: true,
      title: document.title || "",
      url: location.href,
      selectedText,
      headings,
      content: bodyText
    };
  }

  async function clickElement(args) {
    const target = pickElement({
      selector: args?.selector,
      text: args?.text,
      index: args?.index,
      fallbackSelector: "a,button,[role='button'],input[type='submit'],input[type='button']"
    });

    if (!target) {
      return { ok: false, error: "No element found for click." };
    }

    target.scrollIntoView({ block: "center", inline: "center" });
    target.click();

    return {
      ok: true,
      clicked: describeElement(target)
    };
  }

  async function typeText(args) {
    const text = String(args?.text || "");
    if (!text && text !== "") {
      return { ok: false, error: "Missing text." };
    }

    const target = pickElement({
      selector: args?.selector,
      text: args?.targetText,
      index: args?.index,
      fallbackSelector: "textarea,input:not([type='hidden']):not([type='checkbox']):not([type='radio']),[contenteditable='true']"
    });

    if (!target) {
      return { ok: false, error: "No input element found." };
    }

    target.scrollIntoView({ block: "center", inline: "center" });
    target.focus();
    return typeIntoElement(target, text, args?.pressEnter);
  }

  async function typeFocused(args) {
    const text = String(args?.text || "");
    const active = document.activeElement;
    let target = null;

    if (isTextEntryTarget(active) && active !== document.body && active !== document.documentElement) {
      target = active;
    }

    if (!target) {
      const preferX = Number.parseFloat(String(args?.preferX));
      const preferY = Number.parseFloat(String(args?.preferY));
      if (Number.isFinite(preferX) && Number.isFinite(preferY)) {
        const candidates = queryAllSafe(
          "textarea,input:not([type='hidden']):not([type='checkbox']):not([type='radio']),[contenteditable='true']"
        ).filter((node) => isVisible(node) && isTextEntryTarget(node));

        if (candidates.length > 0) {
          candidates.sort((a, b) => {
            const ra = a.getBoundingClientRect();
            const rb = b.getBoundingClientRect();
            const dax = ra.left + ra.width / 2 - preferX;
            const day = ra.top + ra.height / 2 - preferY;
            const dbx = rb.left + rb.width / 2 - preferX;
            const dby = rb.top + rb.height / 2 - preferY;
            return dax * dax + day * day - (dbx * dbx + dby * dby);
          });

          target = candidates[0] || null;
        }
      }
    }

    if (!target) {
      target = pickElement({
        selector: "textarea,input:not([type='hidden']):not([type='checkbox']):not([type='radio']),[contenteditable='true']",
        index: 0,
        fallbackSelector: "textarea,input,[contenteditable='true']"
      });
    }

    if (!target) {
      return { ok: false, error: "No focused or fallback input found." };
    }

    target.scrollIntoView({ block: "center", inline: "center" });
    target.focus();
    return typeIntoElement(target, text, args?.pressEnter);
  }

  async function scrollPage(args) {
    const amount = clampInt(args?.amount, 100, 5000, 900);
    const direction = String(args?.direction || "down").toLowerCase() === "up" ? "up" : "down";
    const delta = direction === "up" ? -amount : amount;

    window.scrollBy({ top: delta, left: 0, behavior: "smooth" });
    await sleep(220);

    return {
      ok: true,
      direction,
      amount,
      scrollY: Math.round(window.scrollY)
    };
  }

  async function extractLinks(args) {
    const limit = clampInt(args?.limit, 1, 100, 20);
    const seen = new Set();
    const links = [];

    const anchors = Array.from(document.querySelectorAll("a[href]"));
    for (const anchor of anchors) {
      if (!isVisible(anchor)) {
        continue;
      }
      const href = anchor.href || "";
      if (!href || seen.has(href)) {
        continue;
      }
      seen.add(href);
      links.push({
        text: safeText(anchor.innerText || anchor.getAttribute("aria-label") || "", 120),
        href
      });
      if (links.length >= limit) {
        break;
      }
    }

    return {
      ok: true,
      count: links.length,
      links
    };
  }

  async function findText(args) {
    const query = String(args?.query || "").trim();
    if (!query) {
      return { ok: false, error: "Missing query." };
    }

    const text = (document.body ? document.body.innerText : "") || "";
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(escaped, "gi");
    const matches = text.match(re);
    const count = matches ? matches.length : 0;

    if (count > 0) {
      try {
        window.find(query, false, false, true, false, false, false);
      } catch {
        // no-op
      }
    }

    return {
      ok: true,
      query,
      count
    };
  }

  async function getViewportInfo() {
    return {
      ok: true,
      viewportWidth: Math.max(0, Math.round(window.innerWidth || 0)),
      viewportHeight: Math.max(0, Math.round(window.innerHeight || 0)),
      devicePixelRatio: Number(window.devicePixelRatio || 1),
      scrollX: Math.round(window.scrollX || 0),
      scrollY: Math.round(window.scrollY || 0)
    };
  }

  async function describeAt(args) {
    const width = Math.max(1, Math.round(window.innerWidth || 1));
    const height = Math.max(1, Math.round(window.innerHeight || 1));
    const x = clampInt(args?.x, 0, Math.max(0, width - 1), Math.floor(width / 2));
    const y = clampInt(args?.y, 0, Math.max(0, height - 1), Math.floor(height / 2));

    const target = document.elementFromPoint(x, y);
    if (!target) {
      return { ok: true, x, y, element: null, description: "nothing", isInteractive: false };
    }

    const tag = (target.tagName || "").toLowerCase();
    const isLink = tag === "a" || target.closest("a") !== null;
    const isButton = tag === "button" || target.closest("button") !== null ||
      target.getAttribute("role") === "button";
    const isInput = isTextEntryTarget(target);
    const isInteractive = isLink || isButton || isInput || tag === "select";

    return {
      ok: true,
      x,
      y,
      element: describeElement(target),
      tag,
      isInteractive,
      isLink,
      isButton,
      isInput,
      innerText: safeText(target.innerText || target.value || "", 120)
    };
  }

  async function clickAt(args) {
    const width = Math.max(1, Math.round(window.innerWidth || 1));
    const height = Math.max(1, Math.round(window.innerHeight || 1));
    const x = clampInt(args?.x, 0, Math.max(0, width - 1), Math.floor(width / 2));
    const y = clampInt(args?.y, 0, Math.max(0, height - 1), Math.floor(height / 2));

    const target = document.elementFromPoint(x, y);
    if (!target) {
      return { ok: false, error: "No clickable element at coordinates." };
    }

    showClickMarker(x, y, "AI click");
    if (typeof target.focus === "function") {
      target.focus({ preventScroll: true });
    }

    const eventInit = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y
    };

    target.dispatchEvent(new MouseEvent("mousemove", eventInit));
    target.dispatchEvent(new MouseEvent("mousedown", eventInit));
    target.dispatchEvent(new MouseEvent("mouseup", eventInit));
    target.dispatchEvent(new MouseEvent("click", eventInit));

    return {
      ok: true,
      x,
      y,
      clicked: describeElement(target)
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    (async () => {
      switch (message?.type) {
        case "GET_PAGE_CONTENT":
          sendResponse(await getPageContent(message));
          return;
        case "CLICK_ELEMENT":
          sendResponse(await clickElement(message));
          return;
        case "TYPE_TEXT":
          sendResponse(await typeText(message));
          return;
        case "TYPE_FOCUSED":
          sendResponse(await typeFocused(message));
          return;
        case "SCROLL_PAGE":
          sendResponse(await scrollPage(message));
          return;
        case "EXTRACT_LINKS":
          sendResponse(await extractLinks(message));
          return;
        case "FIND_TEXT":
          sendResponse(await findText(message));
          return;
        case "GET_VIEWPORT_INFO":
          sendResponse(await getViewportInfo());
          return;
        case "CLICK_AT":
          sendResponse(await clickAt(message));
          return;
        case "DESCRIBE_AT":
          sendResponse(await describeAt(message));
          return;
        default:
          sendResponse({ ok: false, error: "Unknown command." });
      }
    })().catch((error) => {
      sendResponse({ ok: false, error: error.message || "Unhandled content-script error." });
    });

    return true;
  });
})();
