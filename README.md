# Codex Chrome Controller

Chrome extension to control browser actions with GPT/Codex + tool calling.

This project now includes a local backend proxy so your OpenAI key stays on server side.

## Project structure

- `extension`: Chrome extension (popup, options, background agent, content tools)
- `backend`: Node.js proxy server (`/api/chat/completions`)

## Features

- Chat in popup and ask the agent to perform browser tasks
- Multi-step tool-calling loop (reasoning + actions)
- Tab control: list, open, switch, close, reload, navigate, back
- Smart navigation input: `open_tab`/`navigate_tab` accepts URL or plain search query text
- Page control: read content, click, type, scroll, find text, extract links
- Vision actions (`vision_click`, `vision_type`) for hard UI targets (Perplexity-like)
- Vision actions auto-focus target tab/window before screenshot + click/type
- Per-tab conversation memory
- Two connection modes:
  - `proxy` (recommended, secure)
  - `direct` (dev-only, API key stored in extension)

## Setup (recommended: proxy mode)

### 1) Start backend

```bash
cd backend
copy .env.example .env
# or: cp .env.example .env
```

Edit `.env` and set at least:

- `OPENAI_API_KEY=...`
- Optional hardening: `PROXY_AUTH_TOKEN=your-secret-token`

Run:

```bash
npm install
npm start
```

Health check:

- `http://localhost:8787/health`

### 2) Load extension

1. Open `chrome://extensions`
2. Enable `Developer mode`
3. Click `Load unpacked`
4. Select folder: `extension`
5. Open extension Settings:
   - `Connection mode`: `Proxy`
   - `Proxy URL`: `http://localhost:8787`
   - `Proxy bearer token`: set if `PROXY_AUTH_TOKEN` is enabled
   - `Model`: e.g. `gpt-4.1-mini`
   - `Vision model`: any model that supports image input

## Direct mode (dev only)

If you do not run backend, set:

- `Connection mode`: `Direct API`
- `API key`: your key
- `Base URL`: default `https://api.openai.com/v1`
- `Vision model`: image-capable model for `vision_click`

## Notes

- Proxy mode is safer because API key is not stored in the extension.
- Chrome blocks automation on protected pages (`chrome://*`, extension pages, etc.).
- Vision click sends a screenshot to the model and may increase token usage/cost.

## Vision click example

Try prompts like:

- `Use vision_click to click the Ask button on this page.`
- `Use vision_click to open the first source link shown on screen.`
- `Use vision_type to type 'Top 5 AI news today' into the main search box and press Enter.`
