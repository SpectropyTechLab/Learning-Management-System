# AI Classroom remote browser

This service runs each public chapter in a server-side Chromium session. Visitors receive JPEG frames and send mouse/keyboard input. The original HTML and assets are mounted privately into the service; they are not included in the frontend build or served as static files.

## Required deployment configuration

- Deploy this directory as a separate container service using `Dockerfile`.
- Mount approved chapter folders read-only at `/content` and a private `chapters.json` at `/config/chapters.json`.
- Set `AI_CLASSROOM_ORIGIN` to the exact frontend origin, for example `https://www.spectropy.com`.
- Set frontend `VITE_AI_CLASSROOM_BROWSER_URL` to the HTTPS origin of this service at build time.
- Set `AI_CLASSROOM_MAX_SESSIONS` according to container capacity; default is 8. Sessions close after five idle minutes.
- Put the service behind an HTTPS reverse proxy that supports WebSocket upgrades, with request and connection rate limits. The browser origin check is an additional boundary, not a substitute for abuse protection.
- Keep the container's outbound network access disabled unless a specific approved chapter needs a known external asset. The service blocks browser requests outside its private content directory.

`chapters.json` maps exam, subject, and chapter ID to an HTML entry file relative to `/content`:

```json
{
  "jee": {
    "physics": { "current-electricity": "jee/physics/current-electricity/index.html" },
    "chemistry": {}, "maths": {}
  },
  "neet": {
    "physics": { "current-electricity": "neet/physics/current-electricity/index.html" },
    "chemistry": {}, "biology": {}
  }
}
```

The two Current Electricity source files are currently placed in the corresponding ignored private `content/` folders. They are mapped in `chapters.example.json` and named in `frontend/src/pages/auth/aiClassroomCatalog.ts`. Chemistry, Maths, and Biology retain explicitly marked navigation demos until their chapter files arrive. For each new chapter, add its private file path to `chapters.json` and its ID and title to the frontend catalog. Keep original HTML and referenced assets together under the mapped private folder. Do not commit original content into this repository or copy it to `frontend/public`.

For local use, copy `chapters.example.json` to ignored `chapters.json`, install dependencies with `npm install`, and run the service with `AI_CLASSROOM_CONTENT_ROOT` pointing to the absolute local `content/` directory, `AI_CLASSROOM_CATALOG_FILE` pointing to the absolute local `chapters.json`, and `AI_CLASSROOM_ORIGIN` set to the frontend origin. Set `VITE_AI_CLASSROOM_BROWSER_URL` in the frontend local environment to the service URL, then restart Vite. Install Playwright's Chromium browser or set `AI_CLASSROOM_BROWSER_CHANNEL=msedge` to use an installed Edge browser. The Docker deployment mounts these paths at `/content` and `/config/chapters.json` instead.

On Windows, `./start-local.ps1` starts the service on port 18080 using installed Edge and the two ignored private chapter files. Pass `-FrontendOrigin` if Vite runs on a different origin. The frontend uses `http://localhost:18080` automatically in development when no browser URL is set. This local default is excluded from production builds.

This service streams Chromium screencast frames over a WebSocket, capped at about 30 frames per second. The frontend falls back to JPEG frame polling if the WebSocket is unavailable. It is intended for controlled showcase traffic. For high concurrency or lower bandwidth at scale, use a managed real-time video transport while keeping the same private-content boundary.

Visitors can record the displayed output. This design prevents direct delivery of the original HTML, JavaScript, and assets; it does not prevent screen capture or reconstruction from observed behavior.
