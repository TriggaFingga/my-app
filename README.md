<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/e5860361-7bb7-4d8d-a587-55a15001afd6

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `NOTION_API_KEY` in your Vercel environment (or local server env) for `/api/notion/search`
3. Run the app:
   `npm run dev`

## Minimal API endpoints

- `GET /api/health`: basic liveness check
- `GET /api/stations`: fetches more world stations from Radio Browser with server-side cache
  - optional query params: `limit`, `offset`, `country`, `language`, `tag`, `mode` (`strict` | `extended` | `both`)
  - server performs short live stream probes and returns currently reachable audio streams
  - response includes:
    - `strict`: high-confidence playable now
    - `extended`: broader discovery pool
- `POST /api/stations/probe`: quick per-station stream probe (`{ url }`) used before playing extended stations
- `POST /api/notion/search`: proxy to Notion Search API with optional body:
  - `query` (string)
  - `page_size` (integer, defaults to 10, max 20)
