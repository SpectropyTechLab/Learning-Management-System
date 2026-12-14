# Digital Studio developer guide

Digital Studio lets curriculum authors turn a lesson under a syllabus subtopic into a reviewable teaching presentation. They can pair lesson plans and per-Screen scripts with editable Screens, reusable media, simulations, and activities. Review records bind approval to a specific revision, and a release gives staff a stable presentation to reuse while authors revise the next version.

This guide describes repository commit `9825a6f5`, reviewed on 10 December 2026. Status labels describe checked-in implementations. Browser, tenant, Storage, provider availability, and production migration state require environment verification.

- [Complete authoring workflows and controls](AUTHORING.md)
- [Resource authoring, release workflow, and playback](RESOURCES_AND_DELIVERY.md)
- [HTTP contracts](API.md)
- [Database and Storage contracts](DATA_MODEL.md)

## Architecture

The UI says Digital Studio. Its implementation is under [frontend/src/features/teaching-studio](../../frontend/src/features/teaching-studio). The Express entry point mounts Studio routers under `/api`. PostgreSQL holds curriculum and normalized authoring state, review and release state, and runtime attempts. Supabase Storage holds original files and prepared package assets. An immutable release manifest bridges the authoring and playback models.

```mermaid
flowchart LR
  subgraph Browser
    Routes["AppRoutes and RoleRoute"] --> Shell["StudioShell and Studio pages"]
    Shell --> Edit["TeachingStudioPage: ribbon, navigator, canvas, panes"]
    Shell --> Play["StudioSessionPlayerPage: PublishedCanvas and player controls"]
    Edit --> APIs["Studio API adapters and shared Axios client"]
    Play --> APIs
    Play --> Frame["Resource iframe or native renderer"]
  end
  APIs --> Router["Express routes: authentication and role gates"]
  Router --> Control["Controllers: request translation and responses"]
  Control --> Service["Services: scope checks, validation and transactions"]
  Service --> PG["PostgreSQL: curriculum, drafts, manifests and attempts"]
  Service --> Storage["Supabase Storage: originals and runtime assets"]
  Frame --> Runtime["Tokenized runtime asset route"]
  Runtime --> Storage
  Frame -. "versioned postMessage navigation" .-> Play
```

| Layer | Entry points and conventions |
| --- | --- |
| Navigation | [AppRoutes.tsx](../../frontend/src/app/routes/AppRoutes.tsx) lazy-loads the pages. [StudioShell.tsx](../../frontend/src/features/teaching-studio/components/StudioShell.tsx) and LMS dashboards/sidebar expose Studio entry points. |
| Shared frontend | React 19, TypeScript, Vite, Tailwind, Axios and React Router. Shared LMS auth supplies identity. Authoring and playback keep their drafts, selections, dialogs, and timelines in React state and refs. Feature adapters under `api/` translate endpoint envelopes and coordinate deduplication and caching. |
| Geometry and rendering | `TeachingStudioPage` owns editing orchestration. `BlankScreenCanvas` handles freeform authoring and `SlideCanvas` handles slot-based rendering. `StudioSessionPlayerPage` contains `PublishedCanvas` and uses a release or preview projection. `types.ts`, the layout/bounds helpers, and the element renderers connect them. |
| Backend | Node.js 22 as specified by the manifests, Express 4, `pg`, Supabase JS, JWT, Multer, ZIP/OOXML libraries, and document parsers. See [server.js](../../backend/server.js), [config/db.js](../../backend/config/db.js), and [config/supabaseClient.js](../../backend/config/supabaseClient.js). |
| LMS dependencies | Shared authentication and permission cache, client/school context, board-to-subtopic Curriculum APIs, and staff assignments for published scope. Question Bank and Teacher Session Tracker have independent workflows. |
| External integrations | Optional asset provider network calls, approved package CDN origins, browser Clipboard and Fullscreen APIs, BroadcastChannel, and native media support. PDF.js, Chart.js, MathLive, KaTeX, perfect-freehand, and model-viewer cover specialized rendering and editing. |

## Routing and authorization

| Role | Studio entry | Effective Studio boundary |
| --- | --- | --- |
| `super_admin` | `/studio` and authoring routes | Global authoring and published viewing subject to service context and entity rules. Built-in permission bypass. |
| `content_authorizer` | `/studio` plus `/content-authorizer/studio` aliases | Authoring, review, publish, and published views. Canonical/platform or tenant scope is checked by the service. Curriculum and Session access also uses effective `curriculum.*` grants. |
| `client_admin`, `school_owner` | `/studio` and numbered release player | Scoped published content and teaching materials. |
| `teacher` | `/studio` and numbered release player | Published scope based on assignments. Teacher presenter data, teacher release aliases, and persisted branch-run API apply their own guards. |
| `student` | Shared curriculum/layout boundaries where applicable | No Studio workspace or published student player route. |

Author routes cover curriculum, Session Library/setup, plan and scripts, editor selection/workspace, draft preview, review, and resource pages. The shared player URL is `/studio/player/:sessionId/releases/:releaseNumber`. The author preview is `/studio/player/:sessionId/preview`. `/teaching-studio` and `/teaching-studio/sessions/:sessionId` are additional registered authoring routes. Consult the mounted route inventory in the [API reference](API.md) when adding a capability.

`frontend/src/lib/api.ts` supplies the bearer token and handles refresh/error decoding. `backend/middleware/auth.js` verifies the JWT and loads the active account. `attachClientContext` supplies LMS scope. `loadPermissions` merges role grants and user overrides for permission-guarded endpoints. `requireRole` prevents an override from granting an author role. Services additionally enforce record ownership, assignment, or published visibility. Tests and route documentation should describe effective service access as well as router gates.

### Defensive controls and review priorities

- Originals and runtime artifacts use private Storage. Downloads check scope before creating signed URLs or streaming bytes. Release asset requests verify that the version belongs to the selected manifest or an authorized Gap Bridge context. Keep launch URLs and authorization headers out of logs.
- Runtime package inspection bounds archive size, entry count, individual expansion, and compression ratio. It validates entry points, paths, referenced assets, and approved CDN origins. The asset route validates a short-lived signed launch token and sets frame/content policies. Executable packages render through iframe sandbox rules in `StudioResourceFrames.tsx`. Preserve both layers when changing runtime hosting.
- Clipboard HTML/SVG cleaning and normalized import validation run before resource placement. Server-side checks also protect upload, document parsing, element saves, SQL parameters, and tenant lookup. RLS is enabled on several Studio tables. Express uses a direct PostgreSQL connection and server-side Supabase credentials, so application scope checks remain essential.
- The legacy Screen read service checks tenant and Session status for non-author readers. The release service also applies published assignment checks. This policy difference deserves a same-tenant, unassigned staff regression test and a review of whether consumers still need the raw Screen reads.
- Route-level middleware needs regression coverage when order changes. Several Studio routers mount under the common `/api` prefix and use broad middleware, while Resources and workflow explicitly constrain theirs. Exercise teacher discovery, branch/SCORM and author routes through the assembled server after route changes.
- The combination of browser-accessible LMS bearer state, imported markup, third-party assets, and executable teaching packages makes output encoding, CSP, iframe attributes, and origin/source validation sensitive. Review retained metadata and keep author-only script fields out of shared projections.
- Multipart buffering concentrates memory use under concurrent large uploads. Use load tests against upload and preflight paths before raising limits. Deployment-specific controls and live vulnerability status were outside the source review.

## Local setup

Use Node.js 22 and npm with Docker and the Supabase CLI for a self-contained database. The package engine declarations are the version contract. Follow the [root local setup](../../README.md) for local account creation and environment conventions. Use the sanitized `backend/.env.local.example` and `frontend/.env.local.example` as templates. Keep actual values in ignored local files or environment secret settings.

```powershell
npm.cmd ci
npm.cmd --prefix frontend ci
npm.cmd --prefix backend ci
npx.cmd supabase start
node backend/scripts/setup-local-env.mjs
Push-Location backend
node update-superadmin.mjs
node scripts/setup-local-storage.mjs
npm.cmd run seed:permissions
npm.cmd run seed:layouts
Pop-Location
```

The local Storage setup script provisions the shared local LMS buckets. The Studio migrations provision the default private buckets. If local data is empty, create curriculum through the Studio author UI, or inspect `seed:curriculum` and `studio:day9:demo:seed` before using them against a disposable local database. Check the platform and target tenant permission records when testing Content Authorizer. Launch `npm.cmd run dev:backend` and `npm.cmd run dev:frontend` in separate terminals. The local defaults are API port 5000 and frontend port 5100. Open `/studio` after staff login.

| Variables | Responsibility |
| --- | --- |
| `VITE_API_BASE_URL` | Shared API address in `frontend/src/lib/apiBaseUrl.ts`. Set the backend origin. The shared Axios client appends `/api`. |
| `VITE_AUTH_COOKIE_SAMESITE`, `VITE_AUTH_COOKIE_DOMAIN` | Shared frontend authentication cookie options in deployments that set them. |
| `LOCAL_DEV`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `JWT_SECRET` | Local-only URL guard, PostgreSQL connection, service Storage access, and LMS JWT verification. |
| `PORT`, `CORS_ORIGIN`, `ALLOW_PREVIEW_ORIGINS`, `JSON_BODY_LIMIT` | Server binding, permitted frontend origins, preview-origin handling, and request JSON limit (default `50mb`). |
| `STUDIO_DOCUMENTS_BUCKET`, `STUDIO_RESOURCES_BUCKET` | Override private buckets `sessions-scripts-plans` and `studio-resources`. Provision an override before use. |
| `STUDIO_RUNTIME_SECRET`, `STUDIO_RUNTIME_TOKEN_SECONDS`, `STUDIO_RUNTIME_FRAME_ANCESTORS`, `STUDIO_RUNTIME_CDN_ORIGINS` | Runtime signing (JWT secret fallback), expiration, permitted embedding parents, and dependency origin allowlist. |
| `STUDIO_PACKAGE_MAX_FILES`, `STUDIO_PACKAGE_MAX_FILE_BYTES`, `STUDIO_PACKAGE_MAX_TOTAL_BYTES`, `STUDIO_PACKAGE_MAX_COMPRESSION_RATIO` | Runtime package inspection limits. Defaults are 500 files, 25 MiB per file, 100 MiB total, and 200:1. |
| `STUDIO_BRANCH_MAX_DEPTH`, `AUTH_USER_CACHE_TTL_MS`, `PERMISSION_CACHE_TTL_MS`, `PG_*` | Persisted branching depth, cached auth and grant lifetimes, and PostgreSQL pool settings. |

`supabase/config.toml` configures local Supabase. `supabase/migrations/` defines schema and default Studio buckets. `frontend/vite.config.ts` configures the frontend dev/build path. From the root, use `npm.cmd run build` for the frontend build, `npm.cmd run lint` for both applications, or `npm.cmd --prefix backend start` to run Express without watch mode. Frontend dev/build regenerates the bundled activity player through `frontend/scripts/generate-activity-player-bundle.mjs`.

## Test and release checks

```powershell
npm.cmd --prefix frontend run test:studio-foundations
npm.cmd --prefix frontend run test:studio-simulation-runtime
npm.cmd --prefix frontend run test:studio-simulation-sdk
npm.cmd --prefix backend test
Push-Location backend
node --test --test-concurrency=1 tests/studio-route-isolation.test.js tests/studio-session-workflow.test.js
npm.cmd run studio:day10:verify
Pop-Location
```

| Area | Existing evidence | Local acceptance and regression cases |
| --- | --- | --- |
| Curriculum, setup, and documents | `studio-curriculum-import`, `studio-curriculum-document-preview`, `studio-day9-*`, and `studio-day10-documents` | Test parent changes clearing stale children, import conflicts, duplicate/missing script mappings, download integrity, and per-role reads/writes. |
| Editor and presentation | `studio-editor-controls`, `studio-save-batching`, `studio-request-deduplication`, `studio-responsive-touch`, `studio-smart-diagram`, and frontend model tests | Two tabs editing the same Screen, edits during autosave, offline navigation, hidden Screens, multi-select order, touch, and editor/player rendering parity. |
| Imports and assets | `studio-pptx-*`, `studio-import-foundation`, `studio-asset-catalog`, clipboard adapter tests | Compare import report to representative Office slides, check editable content after reload, deny unsupported attachments, and exercise resource deduplication/cleanup on failed import. |
| Publication and access | `studio-session-workflow`, `studio-releases`, `studio-day7-authorization`, `studio-route-isolation` | Validate → review → publish → revise → republish. Confirm the prior release stays viewable. Verify assigned/unassigned teacher and cross-tenant asset and presenter reads. |
| Runtime | `studio-day6-runtime`, `studio-day7-scorm-runtime`, `studio-day7-branch-runtime`, `studio-gap-bridges-*`, four subject-lab suites and the simulation protocol/SDK tests | Run downloads, packaged navigation, timeouts, unsupported formats, SCORM resume, top-level return from bridges, and Presenter Mode in real browser windows. |

Backend tests include source assertions and mocked DB/Storage cases. The repo also has explicit database verification scripts and package/PPTX fixtures. Their presence alone does not establish full browser or deployed end-to-end coverage. Use staging acceptance for MIME/CORS, Office and Clipboard fidelity, iframe policies, assigned staff, multiple-monitor presentation, and input devices. Add repeatable browser coverage around those workflows and the race/recovery cases above.

### Verification in this checkout

The available Node.js runtime was 24.18.0. The simulation runtime and SDK suites passed all 10 tests. The frontend foundations run passed 123 tests and reported one module-load failure because `react-dom` was unavailable. The dependency-free backend editor, touch, request-deduplication, and Gap Bridge checks passed all 59 tests. The route-isolation and save-batching modules could not load `express` or `pg`. Full Node.js 22, browser, database, and deployment verification remains open.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Login works but author controls or Session API fail | Confirm the active role in the LMS account, route group, effective `curriculum.*` permission and cache expiration, then the item's client scope. Check the actual API status and payload. |
| Blank curriculum or published list | Check the selected parent IDs and authored state. Published views require a release, and teachers may require curriculum assignments. Inspect the appropriate list endpoint with the affected identity. |
| Screen conflict or unsaved badge | Compare the sent `revision_no` with the server row. Verify network connectivity and the latest response. Use the conflict dialog to reload or explicitly apply local changes against the latest revision. |
| Submit or publish blocked | Open Issue Details, inspect `GET .../status`, and follow the linked Screen/bridge. Verify the plan, main Screen presence, exact validation and approval revision, and external bridge resolution. |
| Upload works but playback or download fails | Check original and derived keys in the configured private bucket, file metadata, the requested version, published manifest membership, CSP/frame allowlists, token expiry, and browser support. |
| Office import differs from source | Inspect preflight and committed reports for issue codes, fallback mode, slide range and import options. Reproduce with the smallest representative Office fixture. |
| Blank audience window or dead clicker steps | Check popup access, same-origin BroadcastChannel support, the audience URL, animation build stage, and simulation ready/state/acknowledgement messages. |
| Unexpected 500 | Check backend stderr for controller/service exceptions, the first response failure in DevTools, and PostgreSQL migration state. Use IDs, revision numbers, route, and error codes for correlation. |

## Technical debt and extension points

- `TeachingStudioPage.tsx` owns a large number of editor concerns. Extract cohesive state transitions around Screen save, clipboard, or a ribbon family with characterization coverage. Keep render parity with `PublishedCanvas` when changing persisted element data.
- Repeated control markup, entry/alias routes, error envelopes, and old setup components increase coordination cost. Before consolidation, check all live callers, role checks, and legacy stored data.
- Screen save serializes the whole Screen. Batch transitions and cached adjacent data already reduce repeated calls. Measure update payloads, conflict frequency, list query costs, and manifest size before introducing a patch protocol or more caches. See [Studio save performance notes](../../performance-audit/STUDIO_SAVE_PERFORMANCE.md).
- Archive processing and import uploads are buffered. Profile large files, cleanup failures, and concurrent provider/CDN requests. Consider bounded worker processing or staged uploads if measurements justify them.
- Extend components through the actual route, typed adapter, write validator, persistence/manifest serializer, and both authoring and playback render paths. For executable packages, preserve the launch token and navigation protocol contracts.
