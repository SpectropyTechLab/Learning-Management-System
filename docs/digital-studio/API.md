# Digital Studio HTTP API

[Developer guide](DEVELOPER_DOCUMENTATION.md) · [Authoring](AUTHORING.md) · [Resources and delivery](RESOURCES_AND_DELIVERY.md) · [Data model](DATA_MODEL.md)

The paths below are relative to `/api`. Send `Authorization: Bearer <LMS access token>` for authenticated routes. IDs in path parameters are database IDs unless specified; `releaseNumber` is the version number within a Session. Send JSON for writes unless the row specifies multipart. Route gates below describe the declaration. Tenant, assignment, resource-pin, and ownership checks still apply in services.

| Gate | Roles |
| --- | --- |
| A | `super_admin`, `content_authorizer` |
| P | A plus `client_admin`, `school_owner`, `teacher` |
| L | P plus `student` |
| T | `teacher` |
| Token | Signed short-lived launch token in the URL |

Most controllers wrap successful JSON in `{ "data": ... }`. Release endpoints explicitly identified below use `release` or `releases` envelopes. Attachment endpoints return bytes and disposition headers. Structured errors use `{ "error": { "code": "...", "message": "...", "details": ... } }`, with optional details. Some document/SCORM controllers still send `{ "error": "..." }`; workflow validation can send `{ "error": "...", "errors": [...] }`; release errors may contain `details` alongside a string `error`. Read the shared Axios decoder and workflow-specific handler when extending UI messages.

Common responses include **400** invalid IDs/body, **401** authentication, **403** role/scope, **404** missing or inaccessible object, **409** stale revision, blocked delete, or incompatible state, **413** upload size, **422** semantically invalid data, **500** unhandled service failure, and **502** Storage or provider failures where the service maps them. Middleware can vary in its authentication error status and envelope. JSON rows below list success codes.

## Shared Curriculum API

[Curriculum router](../../backend/routes/curriculum.routes.js) uses `curriculum.read` for scoped reads. Writes require author role and `curriculum.create`, `curriculum.update`, or `curriculum.delete`. `curriculum.authorize` is a reserved grant in the permission catalog. The Studio picker uses the nested collections below and the individual `GET/PATCH/DELETE /{plural}/:id` routes. Top-level list routes also exist for `/programs` and `/subjects` and top-level create for those collections.

| Entity | Collection used for list/create | Typical create payload |
| --- | --- | --- |
| Board | `/boards` | `name`, `code` |
| Program | `/boards/:boardId/programs` | `name`, `code` |
| Grade | `/programs/:programId/grades` | `grade_number` |
| Subject | `GET /grades/:gradeId/subjects`, `POST /subjects` | `name`, `code`, `grade_id` |
| Chapter | `/subjects/:subjectId/chapters` | `name`, `chapter_number` |
| Topic | `/chapters/:chapterId/topics` | `name`, `topic_number` |
| Subtopic | `/topics/:topicId/subtopics` | `name`, `display_order` |

The shared Curriculum controller returns its service result directly, with 201 on create and typically 200 on read or update. The controller and [Studio setup adapter](../../frontend/src/features/teaching-studio/api/studioSetupApi.ts) are the contract sources for legacy LMS envelopes and optional curriculum fields.

## Studio route inventory

Each handler maps to its same-family controller under [backend/controllers](../../backend/controllers), except the Screens discovery handlers (`studioDiscovery.controller.js`) and PPTX export (`studioPptxExport.controller.js`). The matching services and [frontend adapters](../../frontend/src/features/teaching-studio/api) define nested objects and defaults. The runtime wildcard is additionally mounted early in [server.js](../../backend/server.js).

### Sessions

[Router](../../backend/routes/studioSessions.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `GET /studio/sessions` | A + `curriculum.read` | 200 | `listAllStudioSessions`. Optional query `status` → `{data:{sessions:[…]}}`. |
| `GET /studio/subtopics/:subtopicId/sessions` | A + `curriculum.read` | 200 | `listSubtopicSessions`. No body → `curriculum` and `sessions`. |
| `POST /studio/subtopics/:subtopicId/sessions` | A + `curriculum.create` | 201 | `createStudioSession`. JSON `title`, optional `description` → new draft Session. |
| `GET /studio/sessions/:sessionId` | A + `curriculum.read` | 200 | `getStudioSession`. No body → Session row. |
| `PATCH /studio/sessions/:sessionId` | A + `curriculum.update` | 200 | `updateStudioSession`. JSON `revision_no`, optional `title`, `description`, `subtopic_id` → draft Session row. |
| `DELETE /studio/sessions/:sessionId` | A + `curriculum.delete` | 200 | `deleteStudioSession`. No body → deleted Session result. |

### Curriculum Import

[Router](../../backend/routes/studioCurriculumImport.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `GET /studio/curriculum/bulk-import/template` | A + `curriculum.create` | 200 | `downloadCurriculumImportTemplate`. No body → XLSX attachment. |
| `POST /studio/curriculum/bulk-import/preview` | A + `curriculum.create` | 200 | `previewCurriculumImport`. Multipart `file` (5 MiB max) → parsed `rows` with match candidates and conflicts. |
| `POST /studio/curriculum/bulk-import/confirm` | A + `curriculum.create` | 201 | `confirmCurriculumImport`. JSON `rows` from reviewed preview with selected IDs → created/matched hierarchy and Sessions. |

### Taxonomy

[Router](../../backend/routes/studioTaxonomy.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `GET /studio/taxonomy` | P | 200 | `listTerms`. Query `type`, `search` → matching taxonomy terms. |
| `POST /studio/taxonomy` | A | 200 | `createTerm`. JSON `type` (`pedagogy`, `bloom`, `target_exam`) and `value` → term. |
| `GET /studio/topics/:topicId/taxonomy` | P | 200 | `getTopicTerms`. No body → Topic associations grouped by type. |
| `PUT /studio/topics/:topicId/taxonomy` | A | 200 | `setTopicTerms`. JSON `pedagogy_ids`, `bloom_ids`, `target_exam_ids` → replaced Topic associations. |
| `GET /studio/screens/:screenId/taxonomy` | P | 200 | `getScreenTerms`. No body → Screen associations and Topic context. |
| `PUT /studio/screens/:screenId/taxonomy` | A | 200 | `setScreenTerms`. JSON `pedagogy_ids`, `bloom_ids` → replaced Screen associations. |

### Documents

[Router](../../backend/routes/studioDocuments.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `POST /studio/sessions/:sessionId/session-plan` | A | 200 | `uploadSessionPlan`. Multipart `file` → current original revision metadata. |
| `PUT /studio/sessions/:sessionId/session-plan` | A | 200 | `uploadSessionPlan`. Multipart `file` → current original revision metadata. |
| `PATCH /studio/sessions/:sessionId/session-plan/content` | A | 200 | `saveSessionPlanContent`. JSON `content` with `rows`, optional boolean `create_missing_taxonomy` → current plan revision. |
| `GET /studio/sessions/:sessionId/session-plan/download` | P | 200 | `downloadSessionPlan`. No body → source attachment bytes. |
| `GET /studio/sessions/:sessionId/session-plan/template` | A | 200 | `downloadSessionPlanTemplate`. No body → plan template attachment. |
| `GET /studio/sessions/:sessionId/session-plan` | P | 200 | `getSessionPlan`. No body → current plan record and structured content. |
| `POST /studio/sessions/:sessionId/session-plan/import-preview` | A | 200 | `previewSessionPlanImport`. Multipart `file` → parsed plan `content`, issues and taxonomy data. |
| `POST /studio/sessions/:sessionId/session-plan/import` | A | 200 | `importSessionPlan`. Multipart `file`, `content` JSON string, optional `create_missing_taxonomy=true` string → saved revision. |
| `POST /studio/sessions/:sessionId/screen-script` | A | 200 | `uploadScreenScript`. Multipart `file` → current Session-level script original metadata. |
| `PUT /studio/sessions/:sessionId/screen-script` | A | 200 | `uploadScreenScript`. Multipart `file` → current Session-level script original metadata. |
| `PATCH /studio/sessions/:sessionId/screen-script/content` | A | 200 | `saveScreenScriptContent`. JSON `content` → current Session-level script source record. |
| `GET /studio/sessions/:sessionId/screen-script/download` | P | 200 | `downloadScreenScript`. No body → source attachment bytes. Teachers are excluded by the original-script service check. |
| `GET /studio/sessions/:sessionId/screen-scripts/template` | A | 200 | `downloadScreenScriptsTemplate`. No body → script template attachment. |
| `GET /studio/sessions/:sessionId/screen-script` | P | 200 | `getScreenScriptSource`. No body → current Session-level script source. |
| `POST /studio/sessions/:sessionId/screen-scripts/import-preview` | A | 200 | `previewScreenScriptImport`. Multipart `file` → parsed scripts and mapping suggestions. |
| `POST /studio/sessions/:sessionId/screen-scripts/import` | A | 200 | `importScreenScripts`. Multipart `file`, `mappings` JSON array string → saved source and mapped revisions. |
| `GET /studio/sessions/:sessionId/screen-scripts` | P | 200 | `listScreenScripts`. No body → per-Screen rows and saved script data. |
| `PUT /studio/sessions/:sessionId/screens/:screenId/script` | A | 200 | `saveScreenScript`. JSON `content` → saved per-Screen script revision. |
| `GET /studio/chapters/:chapterId/curriculum-document` | P | 200 | `getCurriculumDocument`. No body → current chapter document metadata. |
| `GET /studio/chapters/:chapterId/curriculum-document/preview` | P | 200 | `previewCurriculumDocument`. No body → preview descriptor/content, with DOCX HTML. |
| `POST /studio/chapters/:chapterId/curriculum-document` | A | 200 | `uploadCurriculumDocument`. Multipart `file` → current chapter document revision. |
| `PUT /studio/chapters/:chapterId/curriculum-document` | A | 200 | `uploadCurriculumDocument`. Multipart `file` → current chapter document revision. |
| `GET /studio/chapters/:chapterId/curriculum-document/download` | P | 200 | `downloadCurriculumDocument`. No body → original attachment bytes. |

### Layouts

[Router](../../backend/routes/studioLayouts.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `GET /studio/layouts` | L | 200 | `listLayouts`. Query `include_history`, privileged `client_id` → layout rows. |
| `GET /studio/layouts/:layoutId` | L | 200 | `getLayout`. No body → layout definition and metadata. |
| `POST /studio/layouts` | A | 201 | `createLayout`. JSON `layout_key`, `name`, `layout_data_json`, optional `description`, `thumbnail_url`, `canvas_width`, `canvas_height`, `safe_margin`, `is_default`, privileged `client_id` → new layout. |
| `PATCH /studio/layouts/:layoutId` | A | 201 | `updateLayout`. JSON overrides for layout definition → new version. Default layouts are protected. |
| `POST /studio/sessions/:sessionId/screens` | A | 201 | `createScreen`. JSON `title`, `creation_mode` (`blank` or `layout`), optional `layout_id`, `elements`, `screen_settings` → created Screen. |

### Screens

[Router](../../backend/routes/studioScreens.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `GET /studio/discovery` | P | 200 | `discoverPublishedContent`. Query `release_id`, `screen_id`, `type`, `topic_id`, `subtopic_id`, `tags`, `pedagogy`, `bloom`, `target_exam`, `resource_type`, `search`, `limit`, `cursor` → mixed published matches. |
| `GET /studio/screens/discovery` | P | 200 | `discoverScreens`. Query `session_id`, `tags` → matching Screens. |
| `GET /studio/screens/:screenId/branches` | P | 200 | `getBranchDestinations`. Optional query `release_id` → projected destinations for the source Screen. |
| `GET /studio/sessions/:sessionId/screens` | P | 200 | `listSessionScreens`. No body → `session_revision_no`, `screens`. |
| `PATCH /studio/sessions/:sessionId/screens/transitions` | A | 200 | `updateSessionScreenTransitions`. JSON `session_revision_no` and `updates` of `screen_id`/`transition`, or `screen_ids` plus `transition` → revised Screens and revision. |
| `GET /studio/screens/:screenId` | P | 200 | `getScreen`. No body → hydrated Screen, settings, elements, tags and bindings. |
| `PATCH /studio/screens/:screenId` | A | 200 | `saveScreen`. JSON `revision_no`, `elements`, `tags`, optional `title`, `layout_id`, `screen_settings` → hydrated Screen and Session revision. |
| `POST /studio/screens/:screenId/duplicate` | A | 200 | `duplicateScreen`. No body → duplicated Screen and Session revision. |
| `DELETE /studio/screens/:screenId` | A | 200 | `deleteScreen`. No body → deleted ID and Session revision. |
| `PATCH /studio/sessions/:sessionId/screens/reorder` | A | 200 | `reorderScreens`. JSON `session_revision_no`, complete ordered `screen_ids` → revision and updated order. |
| `GET /studio/sessions/:sessionId/sections` | P | 200 | `listScreenSections`. No body → sections with Screen membership. |
| `POST /studio/sessions/:sessionId/sections` | A | 200 | `createScreenSection`. JSON `name`, nonempty `screen_ids`, optional `display_order` → `section`, Session revision. |
| `PATCH /studio/sections/:sectionId` | A | 200 | `updateScreenSection`. Same as create plus JSON `session_id` → `section`, Session revision. |
| `DELETE /studio/sections/:sectionId` | A | 200 | `deleteScreenSection`. No body → deleted ID and Session revision. |

### Pptx Import

[Router](../../backend/routes/studioPptxImport.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `POST /studio/sessions/:sessionId/imports/pptx/preflight` | A | 200 | `preflightPptx`. Multipart `.pptx` `file`, optional `options` JSON string → package stats, slides, issues, defaults. |
| `POST /studio/sessions/:sessionId/imports/pptx/commit` | A | 201 | `commitPptx`. Same multipart fields, with selected options → committed IDs, counts and report. |
| `GET /studio/sessions/:sessionId/exports/pptx` | A | 200 | `exportPptx`. No body → `.pptx` attachment, limited to a compatible retained source deck. |

### Resources

[Router](../../backend/routes/studioResources.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `GET /studio/resources` | A | 200 | `listResources`. Query `resource_type`, `search`, `sort`, `page`, `page_size`, privileged `client_id` → array or paginated result. |
| `GET /studio/asset-catalog/search` | A | 200 | `searchAssetCatalog`. Query `q`, `kind`, `provider`, `composition`, `limit` → result items/provider data. |
| `GET /studio/asset-catalog/preview` | A | 200 | `getAssetCatalogPreview`. Query `provider`, `asset_id` → preview descriptor. |
| `POST /studio/asset-catalog/import` | A | 201 | `importAssetCatalogItem`. JSON `provider`, `provider_asset_id`, optional `title` → imported resource/version. |
| `GET /studio/resources/:resourceId` | A | 200 | `getResource`. No body → resource detail and versions. |
| `GET /studio/resources/:resourceId/usages` | A | 200 | `getResourceUsages`. No body → draft placements and published reference/usage summary. |
| `PATCH /studio/resources/:resourceId` | A | 200 | `renameResource`. JSON `name` → updated resource metadata. |
| `POST /studio/resources` | A | 201 | `createResource`. Multipart name/type, source file/URL, optional metadata → resource and first version. |
| `POST /studio/resources/:resourceId/versions` | A | 201 | `createResourceVersion`. Multipart new source file/URL and optional metadata → immutable new version. |
| `DELETE /studio/resources/:resourceId` | A | 200 | `deleteResource`. No body → deletion result or usage blockers. |

### Resource Runtime

[Router](../../backend/routes/studioResourceRuntime.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `GET /studio/runtime/:launchToken/*` | Token | 200 | `serveRuntimeAsset`. Launch token and wildcard package path → runtime bytes with policy headers. |
| `POST /studio/resource-versions/:versionId/launch` | A | 200 | `launchResourceVersion`. No body → launch descriptor. |
| `GET /studio/resource-versions/:versionId/download` | A | 200 | `downloadResourceVersion`. No body → signed URL, expiration and original filename. |
| `GET /studio/resource-versions/:versionId/preview` | A | 200 | `previewResourceVersion`. No body → signed URL, expiration and MIME. |
| `GET /studio/resource-versions/:versionId/thumbnail` | A | 200 | `thumbnailResourceVersion`. No body → thumbnail descriptor. |
| `GET /studio/resource-versions/:versionId/object-preview` | A | 200 | `previewObjectResourceVersion`. No body → object preview descriptor. |

### Session Workflow

[Router](../../backend/routes/studioSessionWorkflow.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `POST /studio/sessions/:sessionId/submit` | A | 200 | `submitSession`. No body → submitted Session, validation and validation record. |
| `POST /studio/sessions/:sessionId/review` | A | 200 | `reviewSession`. JSON `decision` (`approved` or `rejected`), `comment` required for rejection → review and authorization result. |
| `POST /studio/sessions/:sessionId/publish` | A | 200 | `publishSession`. No body → published release data with workflow status. |
| `GET /studio/sessions/:sessionId/status` | A | 200 | `getSessionStatus`. No body → revision, workflow state, validation, `can_submit`, `can_review`, `can_publish`. |
| `POST /studio/sessions/:sessionId/revise` | A | 200 | `startSessionRevision`. No body → draft with updated revision and previous status. |

### Releases

[Router](../../backend/routes/studioReleases.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `GET /studio/published-chapters` | A | 200 | `listPublishedChapters`. No body → published chapter groups. |
| `GET /studio/published-sessions` | P | 200 | `listPublishedSessions`. No body → scoped published Session summaries. |
| `GET /studio/published-sessions/:sessionId/releases/current` | P | 200 | `getCurrentPublishedRelease`. No body → `{release}` for latest scoped release. |
| `GET /studio/published-sessions/:sessionId/releases` | P | 200 | `listPublishedSessionReleases`. No body → `{releases}` history. |
| `GET /studio/published-sessions/:sessionId/releases/:releaseNumber` | P | 200 | `getPublishedReleaseByNumber`. No body → `{release}` for the scoped number. |
| `POST /studio/published-releases/:releaseId/resource-versions/:versionId/launch` | P | 200 | `launchPublishedResource`. Optional `source_release_id`, `gap_bridge_id` query → launch descriptor for pinned version. |
| `GET /studio/published-releases/:sourceReleaseId/gap-bridges/:gapBridgeId/resolve` | P | 200 | `resolvePublishedGapBridge`. No body → source/target resolution with projected destination. |
| `GET /studio/published-releases/:releaseId/resource-versions/:versionId/preview` | P | 200 | `previewPublishedResource`. Optional bridge context query as for launch → signed preview descriptor. |
| `GET /studio/published-releases/:releaseId/resource-versions/:versionId/object-preview` | P | 200 | `previewPublishedObject`. Optional bridge context query as for launch → object preview descriptor. |
| `GET /studio/published-releases/:releaseId/teaching-materials` | P | 200 | `getPublishedTeachingMaterials`. No body → released materials projection. |
| `GET /studio/published-releases/:releaseId/presenter-data` | T | 200 | `getPublishedPresenterData`. No body → teacher-only script/narration/notes projection. |
| `GET /studio/published-releases/:releaseId/session-plan/download` | P | 200 | `downloadPublishedSessionPlan`. No body → pinned plan attachment. |
| `GET /studio/sessions/:sessionId/player-preview` | A | 200 | `getSessionPlayerPreview`. No body → draft preview projection. |
| `POST /studio/sessions/:sessionId/releases` | A | 201 | `publishSessionRelease`. No body → `{release}` for newly created snapshot. |
| `GET /studio/teacher/sessions/:sessionId/releases/current` | T | 200 | `getCurrentTeacherRelease`. No body → `{release}` for current assigned release. |
| `GET /studio/teacher/sessions/:sessionId/releases` | T | 200 | `listTeacherReleases`. No body → `{releases}` for assigned Session. |
| `GET /studio/teacher/sessions/:sessionId/releases/:releaseNumber` | T | 200 | `getTeacherReleaseByNumber`. No body → `{release}` for the assigned numbered release. |

### Gap Bridges

[Router](../../backend/routes/studioGapBridges.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `GET /studio/gap-bridge-targets` | A | 200 | `searchGapBridgeTargets`. Query `source_session_id`, `search`, `topic_id`, `subtopic_id`, `tags`, `pedagogy`, `bloom`, `target_exam`, `limit`, `cursor` → targets and facets. |
| `GET /studio/screens/:screenId/gap-bridges` | A | 200 | `listGapBridges`. No body → ordered source Screen bridges. |
| `POST /studio/screens/:screenId/gap-bridges/external` | A | 200 | `createExternalGapBridge`. JSON `name`, `external_session_id`, `external_screen_id`, `source_session_revision_no` → external bridge write result. |
| `POST /studio/screens/:screenId/gap-bridges/child` | A | 200 | `createChildGapBridge`. JSON `name`, optional `title`, optional `creation_mode: blank`, `source_session_revision_no` → child and bridge. |
| `PATCH /studio/screens/:screenId/gap-bridges/reorder` | A | 200 | `reorderGapBridges`. JSON `gap_bridge_ids`, `source_session_revision_no` → revised ordering. |
| `PATCH /studio/gap-bridges/:gapBridgeId/move-child` | A | 200 | `moveChildGapBridge`. JSON `target_source_screen_id`, `source_session_revision_no` → moved child link. |
| `PATCH /studio/gap-bridges/:gapBridgeId` | A | 200 | `updateGapBridge`. JSON `name`, `source_session_revision_no` → renamed bridge. |
| `DELETE /studio/gap-bridges/:gapBridgeId` | A | 200 | `deleteGapBridge`. JSON `source_session_revision_no` → deletion and new revision. |

### Branch Runtime

[Router](../../backend/routes/studioBranchRuntime.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `POST /studio/branch-runs` | T | 201 | `createBranchRun`. JSON `release_id`, `session_id`, `screen_id` → run with `id`, `current_depth`. |
| `POST /studio/branch-runs/:runId/enter` | T | 201 | `enterBranch`. JSON `branch_id` or `branch_key`, plus `origin` with `session_id`, `screen_id`, `release_id`, `reveal_state`, `annotations`, `interaction_state`, `focus` → `run`, `checkpoint`, `destination`. |
| `PATCH /studio/branch-runs/:runId/checkpoints/:checkpointId/state` | T | 200 | `updateBranchState`. JSON checkpoint state, including `annotations` → updated checkpoint. |
| `POST /studio/branch-runs/:runId/return` | T | 200 | `returnFromBranch`. No body → `run`, `restored_origin`. |
| `GET /studio/branch-runs/:runId/history` | T | 200 | `getBranchRunHistory`. No body → run checkpoint history. |
| `GET /studio/branch-runs/:runId` | T | 200 | `getBranchRun`. No body → owned run state. |
| `POST /studio/branch-runs/:runId/complete` | T | 200 | `completeBranchRun`. No body → run with completed status. |
| `POST /studio/branch-runs/:runId/abandon` | T | 200 | `abandonBranchRun`. No body → run with abandoned status. |

### Scorm Runtime

[Router](../../backend/routes/studioScormRuntime.routes.js)

| Method and path | Gate | Success | Handler and contract |
| --- | --- | ---: | --- |
| `POST /studio/scorm/attempts` | P | 201 | `startScormAttempt`. JSON `resource_version_id`, optional `release_id`, `source_release_id`, `gap_bridge_id`, `resume` → attempt and launch. |
| `GET /studio/scorm/attempts/:attemptId` | P | 200 | `getScormAttempt`. No body → owned attempt and SCO state. |
| `POST /studio/scorm/attempts/:attemptId/commit` | P | 200 | `commitScormAttempt`. JSON `sco_identifier`, `data`, optional `event` → updated attempt state. |
| `POST /studio/scorm/attempts/:attemptId/navigate` | P | 200 | `navigateScormAttempt`. JSON `direction`, optional `sco_identifier` → attempt and destination launch. |

## Payload and response examples

Illustrative IDs and URLs are synthetic. Collections and projected objects may include further metadata or nullable fields.

**Draft Screen save.** Preserve the current array values when editing one property. This example saves an empty blank Screen.

```http
PATCH /api/studio/screens/21
Content-Type: application/json

{"revision_no":3,"title":"Introduction","layout_id":null,"elements":[],"tags":[],"screen_settings":{}}
```

```json
{"data":{"id":21,"revision_no":4,"session_revision_no":9,"title":"Introduction","layout_id":null,"elements":[],"tags":[],"screen_settings_json":{}}}
```

Each editable element typically includes `id`, `type`, `slotId`, `content`, and `position`. `studioScreensApi.ts` handles legacy table encoding, and `studioScreens.service.js:normalizeElements` validates the persisted shape and resource/Zoom references. Fetch the Screen before saving after a revision conflict.

**Plan and scripts.** The example below includes the required fields for a manual plan row. Use an existing pedagogy term or set `create_missing_taxonomy` after confirming creation. Plan saves also return Screen mappings and a created-Screen count when synchronization runs. The full field lists are `SESSION_PLAN_FIELDS` and `SCREEN_SCRIPT_FIELDS` in `studioDocumentsApi.ts`.

```json
{
  "content": {
    "rows": [{
      "time_duration": "5 min",
      "screen_mapped": "1",
      "learning_objective_evidence": "Explain the first observation",
      "pedagogy": "Guided discussion",
      "teacher_action_todo": "Show the diagram",
      "narration_dialogue_cue": "What changed between the two views?",
      "student_action_reflection": "Describe one difference"
    }]
  },
  "create_missing_taxonomy": true
}
```

For file preview, use multipart `file`. For mapped import, use `file` and a JSON-serialized `mappings` array. Select target Screen IDs from the preview and send items with `screen_id` and `content`. Document multipart limits are 25 MiB for files and 10 MiB for fields. Document downloads use `Content-Type`, `Content-Length`, `Content-Disposition`, `X-Content-SHA256`, and `X-Studio-Document-Revision`.

**Resource upload.** Multipart form data uses `name`, `resource_type`, and optionally `description` on the resource create route. For file-backed media add `file`; for links use `external_url`. Optional metadata includes `width`, `height`, `duration_seconds`, `entry_point`, and `metadata_json` as a serialized object. The version endpoint takes the source and version fields, with the Resource identity in the URL.

```json
{"data":{"url":"https://storage.example.test/signed-preview","expires_in_seconds":300,"mime_type":"image/png"}}
```

**PowerPoint import.** Multipart `file` plus an `options` JSON string on commit. Example option value:

```json
{"selected_slide_ids":["ppt/slides/slide1.xml"],"insertion_mode":"end","formatting":"source","fit_mode":"fit","fallback":"picture","animations":true}
```

Insertion can be `start`, `end`, or `after`; use `after_screen_id` with the last option. Formatting is `source` or `destination`, fit is `fit` or `preserve`, and fallback is `picture`, `placeholder`, or `skip`. Match slide IDs to preflight. The `PptxImportResult` interface describes committed rows, deduplicated resource count, issues, and report.

**Workflow and release.** Review body `{"decision":"rejected","comment":"Clarify the opening explanation."}` records feedback. `POST /studio/sessions/:sessionId/publish` uses `{data: ...}`; the REST alias `POST /studio/sessions/:sessionId/releases` returns 201 and `{release: ...}`. Read a numbered release with `GET /studio/published-sessions/:sessionId/releases/:releaseNumber`. The `PublishedRelease`, `PublishedScreen`, `PublishedTeachingMaterials`, and `PublishedPresenterData` types in `studioPublishedApi.ts` describe the projected response.

**SCORM.** Start with `{"resource_version_id":42,"release_id":8,"resume":true}`; author preview can use version access without the published context. Commit supplies a SCO identifier and edition-specific CMI `data`. Navigation uses the request fields in the route table and the supported actions in `chooseScormDestination`.

**Standard structured conflict.**

```json
{"error":{"code":"STALE_SESSION_REVISION","message":"Session revision is stale; reload before saving"}}
```

## Router composition

The tables show the handlers' declared access. Some routers mount broad `router.use` authorization under a shared prefix. In [server.js](../../backend/server.js), the author-only Gap Bridge and Sessions routers can intercept unmatched requests before later branch/SCORM routes. The broad document reader gate can also affect subsequent nominal layout student access. Recheck real-server results when exposing these APIs. Namespace-specific middleware in the Resources and workflow routers illustrates how to keep role checks local to a route family.
