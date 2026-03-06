# Backend Proxy

Secure proxy for the Chrome extension. The extension sends chat payloads here, and this server forwards them to OpenAI.

It also supports vision payloads (image input) used by `vision_click` in the extension.

## Run

```bash
cp .env.example .env
```

Set `OPENAI_API_KEY` in `.env`, then:

```bash
npm install
npm start
```

Server default URL: `http://localhost:8787`

## Endpoints

- `GET /health`
- `POST /api/chat/completions`

Optional security: set `PROXY_AUTH_TOKEN` and use the same token in extension settings.
