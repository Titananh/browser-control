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

const formEl = document.getElementById("settings-form");
const statusEl = document.getElementById("status");
const connectionModeEl = document.getElementById("connectionMode");
const proxyFieldsEl = document.getElementById("proxy-fields");
const directFieldsEl = document.getElementById("direct-fields");
const proxyUrlEl = document.getElementById("proxyUrl");
const proxyTokenEl = document.getElementById("proxyToken");
const apiKeyEl = document.getElementById("apiKey");
const baseUrlEl = document.getElementById("baseUrl");
const modelEl = document.getElementById("model");
const visionModelEl = document.getElementById("visionModel");
const maxStepsEl = document.getElementById("maxSteps");

function sanitizeSettings(input) {
  const connectionMode = String(input.connectionMode || DEFAULT_SETTINGS.connectionMode).trim();
  const proxyUrl = String(input.proxyUrl || DEFAULT_SETTINGS.proxyUrl)
    .trim()
    .replace(/\/$/, "");
  const baseUrl = String(input.baseUrl || DEFAULT_SETTINGS.baseUrl)
    .trim()
    .replace(/\/$/, "");
  const model = String(input.model || DEFAULT_SETTINGS.model).trim();
  const visionModel = String(input.visionModel || model || DEFAULT_SETTINGS.visionModel).trim();
  const maxStepsRaw = Number.parseInt(String(input.maxSteps || DEFAULT_SETTINGS.maxSteps), 10);
  const maxSteps = Number.isFinite(maxStepsRaw)
    ? Math.max(1, Math.min(12, maxStepsRaw))
    : DEFAULT_SETTINGS.maxSteps;

  return {
    connectionMode: connectionMode === "direct" ? "direct" : "proxy",
    proxyUrl,
    proxyToken: String(input.proxyToken || "").trim(),
    apiKey: String(input.apiKey || "").trim(),
    baseUrl,
    model,
    visionModel,
    maxSteps
  };
}

function renderMode() {
  const mode = connectionModeEl.value === "direct" ? "direct" : "proxy";
  const showProxy = mode === "proxy";
  proxyFieldsEl.style.display = showProxy ? "block" : "none";
  directFieldsEl.style.display = showProxy ? "none" : "block";
}

async function loadSettings() {
  const data = await chrome.storage.local.get("settings");
  const settings = sanitizeSettings({ ...DEFAULT_SETTINGS, ...(data.settings || {}) });

  connectionModeEl.value = settings.connectionMode;
  proxyUrlEl.value = settings.proxyUrl;
  proxyTokenEl.value = settings.proxyToken;
  apiKeyEl.value = settings.apiKey;
  baseUrlEl.value = settings.baseUrl;
  modelEl.value = settings.model;
  visionModelEl.value = settings.visionModel;
  maxStepsEl.value = String(settings.maxSteps);
  renderMode();
}

connectionModeEl.addEventListener("change", () => {
  renderMode();
});

formEl.addEventListener("submit", async (event) => {
  event.preventDefault();

  const settings = sanitizeSettings({
    connectionMode: connectionModeEl.value,
    proxyUrl: proxyUrlEl.value,
    proxyToken: proxyTokenEl.value,
    apiKey: apiKeyEl.value,
    baseUrl: baseUrlEl.value,
    model: modelEl.value,
    visionModel: visionModelEl.value,
    maxSteps: maxStepsEl.value
  });

  await chrome.storage.local.set({ settings });
  statusEl.textContent = "Saved.";
  setTimeout(() => {
    if (statusEl.textContent === "Saved.") {
      statusEl.textContent = "";
    }
  }, 1800);
});

loadSettings().catch((error) => {
  statusEl.textContent = `Load error: ${error.message}`;
});
