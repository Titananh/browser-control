"use strict";

const cors = require("cors");
const dotenv = require("dotenv");
const express = require("express");

dotenv.config();

const PORT = Number.parseInt(process.env.PORT || "8787", 10);
const OPENAI_API_KEY = String(process.env.OPENAI_API_KEY || "").trim();
const OPENAI_BASE_URL = String(process.env.OPENAI_BASE_URL || "https://api.openai.com/v1")
  .trim()
  .replace(/\/$/, "");
const OPENAI_MODEL = String(process.env.OPENAI_MODEL || "gpt-4.1-mini").trim();
const PROXY_AUTH_TOKEN = String(process.env.PROXY_AUTH_TOKEN || "").trim();
const ALLOW_ORIGIN_RAW = String(process.env.ALLOW_ORIGIN || "*").trim();

const allowedOrigins = ALLOW_ORIGIN_RAW === "*"
  ? true
  : ALLOW_ORIGIN_RAW.split(",")
      .map((v) => v.trim())
      .filter(Boolean);

const app = express();

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);
app.use(express.json({ limit: "12mb" }));

function getBearerToken(authHeader) {
  const raw = String(authHeader || "").trim();
  if (!raw.toLowerCase().startsWith("bearer ")) {
    return "";
  }
  return raw.slice(7).trim();
}

function requireProxyToken(req, res, next) {
  if (!PROXY_AUTH_TOKEN) {
    next();
    return;
  }

  const token = getBearerToken(req.headers.authorization);
  if (token !== PROXY_AUTH_TOKEN) {
    res.status(401).json({ ok: false, error: "Unauthorized" });
    return;
  }

  next();
}

function clampNumber(value, min, max, fallback) {
  const n = Number.parseFloat(String(value));
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, n));
}

function buildChatPayload(body) {
  const messages = Array.isArray(body?.messages) ? body.messages : null;
  if (!messages || messages.length === 0) {
    throw new Error("Invalid payload: messages array is required.");
  }

  const model = typeof body.model === "string" && body.model.trim() ? body.model.trim() : OPENAI_MODEL;

  const payload = {
    model,
    messages,
    temperature: clampNumber(body.temperature, 0, 2, 0.2)
  };

  if (Array.isArray(body.tools)) {
    payload.tools = body.tools;
  }

  if (typeof body.tool_choice !== "undefined") {
    payload.tool_choice = body.tool_choice;
  }

  if (typeof body.parallel_tool_calls === "boolean") {
    payload.parallel_tool_calls = body.parallel_tool_calls;
  }

  return payload;
}

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    mode: "proxy",
    hasApiKey: Boolean(OPENAI_API_KEY),
    baseUrl: OPENAI_BASE_URL,
    defaultModel: OPENAI_MODEL,
    protected: Boolean(PROXY_AUTH_TOKEN)
  });
});

app.post("/api/chat/completions", requireProxyToken, async (req, res) => {
  if (!OPENAI_API_KEY) {
    res.status(500).json({ ok: false, error: "Server missing OPENAI_API_KEY." });
    return;
  }

  let payload;
  try {
    payload = buildChatPayload(req.body || {});
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message || "Invalid request body." });
    return;
  }

  try {
    const upstream = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify(payload)
    });

    const text = await upstream.text();
    const contentType = upstream.headers.get("content-type") || "application/json";

    res.status(upstream.status);
    res.setHeader("Content-Type", contentType);
    res.send(text);
  } catch (error) {
    res.status(502).json({ ok: false, error: `Upstream request failed: ${error.message}` });
  }
});

app.use((_req, res) => {
  res.status(404).json({ ok: false, error: "Not found" });
});

app.listen(PORT, () => {
  console.log(`Codex proxy listening on http://localhost:${PORT}`);
});
