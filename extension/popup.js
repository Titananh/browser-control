const messagesEl = document.getElementById("messages");
const timelineEl = document.getElementById("timeline");
const formEl = document.getElementById("chat-form");
const promptEl = document.getElementById("prompt");
const sendEl = document.getElementById("send");
const resetEl = document.getElementById("reset-chat");
const statusLineEl = document.getElementById("status-line");
const openOptionsEl = document.getElementById("open-options");

let busy = false;

function setBusy(isBusy) {
  busy = isBusy;
  sendEl.disabled = isBusy;
  promptEl.disabled = isBusy;
  statusLineEl.textContent = isBusy ? "Agent is working..." : "Ready";

  if (isBusy) {
    clearTimeline();
    timelineEl.classList.add("active");
  }
}

function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function scrollTimelineToBottom() {
  timelineEl.scrollTop = timelineEl.scrollHeight;
}

function addBubble(role, text) {
  const div = document.createElement("div");
  div.className = `bubble ${role}`;
  div.textContent = text;
  messagesEl.appendChild(div);
  scrollToBottom();
}

function shortText(value, max = 200) {
  if (typeof value !== "string") {
    try {
      value = JSON.stringify(value);
    } catch {
      value = String(value);
    }
  }
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, max)}...`;
}

function clearTimeline() {
  timelineEl.innerHTML = "";
}

function addTimelineStep(stepType, detail) {
  const div = document.createElement("div");
  const okClass = detail.ok === true ? " step-ok" : detail.ok === false ? " step-fail" : "";
  div.className = `timeline-step step-${stepType}${okClass}`;

  const label = document.createElement("span");
  label.className = "step-label";

  const detailSpan = document.createElement("span");
  detailSpan.className = "step-detail";

  switch (stepType) {
    case "thinking":
      label.textContent = `Step ${detail.step || "?"}`;
      detailSpan.textContent = "Thinking...";
      break;
    case "tool_call":
      label.textContent = detail.tool || "tool";
      detailSpan.textContent = detail.args ? shortText(detail.args, 120) : "called";
      break;
    case "tool_result": {
      const status = detail.ok ? "OK" : "FAIL";
      label.textContent = `${detail.tool || "tool"} ${status}`;
      detailSpan.textContent = detail.summary ? shortText(detail.summary, 150) : "";
      break;
    }
    case "answer":
      label.textContent = "Answer";
      detailSpan.textContent = detail.text ? shortText(detail.text, 200) : "Done.";
      break;
    default:
      label.textContent = stepType;
      detailSpan.textContent = shortText(JSON.stringify(detail), 150);
  }

  div.appendChild(label);
  div.appendChild(detailSpan);
  timelineEl.appendChild(div);
  scrollTimelineToBottom();

  // Remove the previous "thinking" step's pulse when a new step arrives
  // (thinking is replaced by tool_call or answer)
  if (stepType !== "thinking") {
    const steps = timelineEl.querySelectorAll(".step-thinking");
    for (const s of steps) {
      s.classList.remove("step-thinking");
      s.classList.add("step-thought");
    }
  }
}

async function loadInitialState() {
  const settingsStatus = await chrome.runtime.sendMessage({ type: "GET_SETTINGS_STATUS" });
  if (!settingsStatus?.ok) {
    addBubble("assistant", "Cannot read settings status.");
    return;
  }

  if (!settingsStatus.isConfigured) {
    if (settingsStatus.connectionMode === "proxy") {
      addBubble("assistant", "Set Proxy URL in Settings before chatting.");
    } else {
      addBubble("assistant", "Set your API key in Settings before chatting.");
    }
  } else {
    addBubble(
      "assistant",
      `Connected: ${settingsStatus.model} (vision: ${settingsStatus.visionModel}) via ${settingsStatus.connectionMode} @ ${settingsStatus.endpoint}`
    );
  }

  const history = await chrome.runtime.sendMessage({ type: "GET_CONVERSATION" });
  if (history?.ok && Array.isArray(history.messages)) {
    for (const msg of history.messages) {
      if (msg.role === "user" || msg.role === "assistant") {
        addBubble(msg.role, msg.content || "");
      }
    }
  }
}

async function sendPrompt(text) {
  if (!text || busy) {
    return;
  }

  addBubble("user", text);
  setBusy(true);

  try {
    const result = await chrome.runtime.sendMessage({ type: "CHAT", prompt: text });

    // Collapse timeline after agent finishes
    setTimeout(() => {
      timelineEl.classList.remove("active");
    }, 2500);

    if (!result?.ok) {
      addBubble("assistant", `Error: ${result?.error || "Unknown error"}`);
      return;
    }

    addBubble("assistant", result.answer || "Done.");
  } catch (error) {
    addBubble("assistant", `Error: ${error.message}`);
  } finally {
    setBusy(false);
  }
}

formEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = promptEl.value.trim();
  if (!text) {
    return;
  }
  promptEl.value = "";
  await sendPrompt(text);
});

resetEl.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "RESET_CHAT" });
  messagesEl.innerHTML = "";
  clearTimeline();
  timelineEl.classList.remove("active");
  addBubble("assistant", "Conversation reset for this tab.");
});

openOptionsEl.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

for (const button of document.querySelectorAll("[data-quick]")) {
  button.addEventListener("click", async () => {
    await sendPrompt(button.dataset.quick || "");
  });
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "AGENT_TOOL_EVENT") {
    const payload = message.payload || {};
    addBubble("tool", `Tool: ${payload.tool}\n${shortText(payload.result, 320)}`);
    return;
  }

  if (message?.type === "AGENT_STEP_EVENT") {
    const payload = message.payload || {};
    addTimelineStep(payload.stepType || "unknown", payload);
    return;
  }
});

loadInitialState().catch((error) => {
  addBubble("assistant", `Init error: ${error.message}`);
});
