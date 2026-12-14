# Authoring and editor

[Developer guide](DEVELOPER_DOCUMENTATION.md) · [API](API.md) · [Data model](DATA_MODEL.md)

Authors enter through Studio navigation or the Session Library. Use the authoring role and appropriate curriculum scope. For an end-to-end exercise, create a curriculum path and Session, save a plan, create a Screen, optionally map its script, then preview and submit. [Publication and playback](RESOURCES_AND_DELIVERY.md#review-publication-and-revision) describe the continuation.

## Curriculum, setup, and Sessions

| Surface and status | Workflow and rules | Implementation and persistence |
| --- | --- | --- |
| Curriculum hierarchy · Fully implemented | Pick Board → Program → Grade → Subject → Chapter → Topic → Subtopic. Parent changes clear dependent selectors. Add/edit/remove at the applicable level, using codes for named identifiers and numbers/order where requested. Mutations are role- and permission-gated and scoped to the selected records. | `StudioCurriculumPage.tsx`, `StudioContextPicker.tsx`, `setup/selectionState.ts`, `studioSetupApi.ts`, shared `curriculum.routes.js` and `curriculum.service.js`. Persist in the shared curriculum tables. |
| Bulk curriculum import · Fully implemented | From Curriculum, download the XLSX template, upload a workbook to preview, inspect matches and conflict candidates, resolve conflicts, then confirm selected rows. Hierarchy cells may inherit the preceding row's context. New Sessions and hierarchy records are created in a transaction on confirmation. Preview writes no curriculum records. | `StudioCurriculumBulkImport.tsx`, `studioCurriculumImportApi.ts`, `studioCurriculumImport.service.js`. The workbook has explicit column names; order is derived. Server resolves identities and conflicts again on confirmation. |
| Session Setup and editor entry · Fully implemented | Select the curriculum path, then choose an existing Session or create one with title and optional description. Continue to the editor from the selected Session. Setup distinguishes selection from creation and disables actions until required ancestors are chosen. | `setup/StudioSessionSetupPage.tsx`, `StudioEditorEntryPage.tsx`, `studioSetupApi.ts`. `createStudioSession` validates the subtopic ownership, allocates the next number, and inserts a draft. |
| Session Library · Fully implemented | Search, open/clear curriculum filters, apply status filters, switch list/cards, and open the row/card menu. Actions depend on workflow state and include editor/review, plan/scripts, preview or published release history, and deletion confirmation. | `StudioSessionLibraryPage.tsx`, `studioSessionLibraryApi.ts`, `studioSessions.service.js`. Session update uses `revision_no`; the service rejects stale or non-draft updates. Deletion permits draft/rejected Sessions, checks release and other references, and reports conflicts. Renumbering and destination scope are handled server-side for moves. |
| Taxonomy · Fully implemented | Choose or create taxonomy terms where a picker is enabled. Topic metadata supports pedagogy, Bloom, and target exam. Screen metadata supports pedagogy and Bloom, with topic context supplying defaults where applicable. Save updates associations and metadata used in discovery and suitable release projections. | `StudioTaxonomySelect.tsx`, `studioTaxonomyApi.ts`, `studioTaxonomy.service.js`. Term `type` and normalized code scope identity. Set operations validate selected term types and replace associations. |

Frontend paths in this chapter are relative to [frontend/src/features/teaching-studio](../../frontend/src/features/teaching-studio), and Studio services are under [backend/services](../../backend/services).

## Plans, scripts, and source documents

| Feature and status | User actions, validation, and result |
| --- | --- |
| Chapter curriculum document · Fully implemented, browser preview limited to DOCX | Select a Chapter, inspect the current document, open preview, upload/replace as an author or download the source where allowed. `CurriculumDocumentViewer` uses `studioDocumentsApi.ts`. `studioCurriculumDocuments.service.js` creates revision rows, validates download size and SHA-256, and sanitizes generated DOCX HTML. |
| Session Plan · Fully implemented | In `StudioSessionPlanPage.tsx`, open a Session, download the template or current original, import a file to review parsed rows or edit a plan manually. Add/remove and edit rows, resolve available taxonomy options, then save/confirm. The eleven row fields describe duration, mapped Screen, learning objective/evidence, pedagogy, resources/assets, teacher action, narration, student action, Bloom/skills, references, and assessment. Text is stored as structured data. File imports retain the original. |
| Screen Script · Fully implemented | In `StudioSessionScriptsPage.tsx`, download the template/current source, preview an imported document, match parsed sections to actual Screens, and confirm valid mappings. Select and edit a Screen's script through `StructuredScreenScriptEditor.tsx`. Structured text, sections, table blocks and teacher/production notes feed the editor's View → Screen Script overlay and the reviewed/released projections as allowed. |
| Legacy upload/content paths · Supported compatibility | The legacy Session-level `screen-script` and document upload/content APIs remain mounted. Their original/source state is distinct from normalized per-Screen revisions. `validateContent` recognizes legacy script originals as a compatibility case. |
| Older setup components · Unused by current route entries | `setup/StudioSessionPlanPage.tsx`, `setup/StudioScriptPlanPage.tsx`, and `setup/StudioCurriculumPage.tsx` have historical flows. `AppRoutes.tsx` mounts the feature-root Curriculum and Plan pages and the feature-root Scripts page. |

`studioDocuments.service.js` implements original upload, template/download, import preview and commit, manual save, and per-Screen script listing. `studioDocumentParser.service.js` parses DOCX into editable plan rows and script sections. The UI reports parse and mapping problems before commit. Current and historical revisions live in `session_documents`, `screen_script_revisions`, and `chapter_curriculum_documents`. See [API examples](API.md) for multipart versus JSON requests.

- **Plan save and import.** At least one row is required. Every row needs time, Screen mapped, objective/evidence, pedagogy, teacher action, narration and student action. `synchronizePlanScreens` assigns rows to main Screens in display order, creates blank main Screens as needed, and refreshes only the plan-derived Screen taxonomy mappings. Unknown pedagogy or Bloom values require confirmation or correction.
- **Script mapping.** Import preview exposes mapped, invalid, unmatched and excess script counts. Confirmation sends selected mappings with same-Session Screen IDs. Imported per-Screen revisions reference the Session-level source document. Editing a draft/rejected Screen script creates a new manual revision. A teacher's access to published session-plan materials does not grant original Screen Script downloads.

### Stored layout catalog

`StudioLayoutGallery` offers 14 seeded default layouts (`LYT-001` through `LYT-014`) and the latest visible custom versions. The default catalog spans lesson opening, prerequisite checks, worked models/examples, comparison and inquiry, questions/practice, misconception repair, collaboration, media observation, data, reflection and summary. The catalog in `targetLayouts.ts` defines slot bounds and guidance. Apply selects a stored layout revision. Edit can create a custom copy of a default or a new version of a custom layout. `StudioCustomLayoutForm` validates name and slot definitions, supports Add/Remove Slot, Cancel and Save, and preserves applied historical layout IDs. `validateLayoutDefinition` checks canvas and margin bounds, slot identity, type compatibility and overlap.

### Zoom and Section dialogs

`StudioZoomPanel` offers a single target Screen, a single Section, or multiple sections in Summary mode. The Screen chooser excludes the current Screen. The Section form takes a name and one or more member Screens; Save Section persists membership and reloads the list. Delete Section can be blocked by an existing Zoom reference. The router also exposes section updates. Insert places cards on the draft canvas; Save persists their link data.

## Editor state and save lifecycle

`TeachingStudioPage.tsx` loads the session/screen list and workflow, selects a Screen, and hydrates the draft and authoring selection. The Screen navigator can be collapsed and reopened, uses Session and Screen selectors, provides a thumbnail rail, and supports show/hide and pointer reordering. The selected Screen, element selection, undo/redo snapshots, transition preview, application settings, and inspector state drive the ribbon and canvas.

```mermaid
sequenceDiagram
  actor Author
  participant UI as TeachingStudioPage
  participant API as studioScreensApi / saveScreen
  participant DB as PostgreSQL
  Author->>UI: Edit canvas, format, or move an element
  UI->>UI: Update draft and history
  UI->>API: PATCH Screen with current revision
  API->>DB: Lock and check Screen, normalize data, sync rows
  alt Current revision
    DB-->>API: Screen and new revision numbers
    API-->>UI: Merge with any edit made in flight
  else Stale revision
    API-->>UI: 409 conflict
    UI->>Author: Show server and local recovery actions
  end
```

- `updateElement` and related handlers update editable state. `saveScreenDraft` runs on Save/Ctrl or Cmd+S, navigation, or a 1.6-second autosave timer. Dirty, offline, read-only, in-flight, and conflict flags decide whether to send. History survives successful autosave.
- The payload includes `revision_no`, title, layout, complete element and tag arrays, and Screen settings. `studioScreens.service.js:saveScreen` locks the row, checks revision, validates layout/elements, updates rows/resource mappings, and returns a hydrated Screen with Session revision. Reordering and bulk transitions compare Session revision; `updateSessionScreenTransitions` can apply a common transition or per-Screen updates.
- `handleScreenSaveFailure` detects stale data and fetches current server state. The conflict dialog offers server reload or explicit local recovery. Offline state keeps the current local draft in the editor and blocks save-dependent navigation. Browser shutdown/reload recovery has no verified durable offline queue.
- `studioScreenPreloadModel.ts`, `studioScreenResourceCache.ts`, and `studioSessionPreviewCache.ts` reuse safe preview metadata and prioritize adjacent Screens. Recheck version and revision keys if a preview looks stale.

## Ribbon, canvas, inspectors, and dialogs

The control groups below are implemented through `TeachingStudioPage.tsx`'s ribbon switch and child components. `studioRibbonModel.ts` decides permanent and contextual tabs. `StudioAdaptiveRibbon` compacts groups in narrow viewports. Contextual buttons depend on selection type, read-only state, and the active tool. Presentation controls are covered in [Resources and delivery](RESOURCES_AND_DELIVERY.md).

| Control group | Actions and data path |
| --- | --- |
| Home and Clipboard | Back, undo/redo, Save, Add Screen, Import PowerPoint, Metadata, Rename, Delete, Edit/Remove Layout. Cut/copy/paste, paste variants and Format Painter share `StudioClipboardGroup` and `studioClipboardModel`. Delete Elements, Layers, Properties, Link, Crop & Fit, Group/Ungroup operate on selection. |
| Screen navigator and dialogs | Add Screen takes title/layout/taxonomy; duplicate copies authoring data through the service. Rename, remove, show/hide and drag reorder operate on current Screen IDs. Layout change maps compatible slots and exposes a confirmation when placement changes. Dialogs cover Screen, layout, delete, metadata, script, conflict, publication issues, asset search, resource upload, Zoom, and Start Session Update. |
| Insert | New Screen, PowerPoint, text, table dimensions grid, Resources (upload/library), assets, shapes/illustrations, diagram, charts and navigation tools. Resource tools select file/version and create a placement through `resourcePlacement.ts`. Zoom tools open Screen/Section/Summary selection; `screen_zoom_links` and section membership supply targets. External or internal Gap Bridge actions use their dedicated pane/API. |
| Canvas | Freeform or layout-backed view, guide and viewport zoom, single/multi-selection, direct drag, edge/corner resize, rotation, grouping, per-layer hide/lock/reorder, and touch-aware pointer interactions. `BlankScreenCanvas`, `SlideCanvas`, `StudioLayersPanel`, `studioLayerModel` and bounds helpers translate interaction into layout coordinates, settings, and element content/style. Elements can extend beyond the canonical canvas where the model permits. |
| Text and Equations | Text toolbar changes family, size, weight, alignment, lists, colors, and links applied to caret/selection. Insert an equation as standalone or inline at the current caret. Equation ribbon groups insert symbols/templates; MathLive edits LaTeX and supports a virtual keyboard, KaTeX renders it. Placeholder cleanup and caret ownership live in `studioEquationPlaceholders` and the inline equation/control models. |
| Draw and Drawing | Select and freehand tools use color/stroke controls; Undo Ink, Redo Ink and Clear Ink manage author strokes. Author ink persists with Screen settings, separate from teacher annotations. Pointer/touch behavior lives in the canvas and drawing helpers; floating whiteboards have separate view state. |
| Design and View | Layout gallery, contextual background fill or image from uploaded/library media, Guides, Selection Pane, Screen Script, Refresh, Fullscreen. `layoutApplication.ts` applies slot remapping. Screen Script viewer surfaces saved content and download actions. |
| Transitions | Preview and select a transition, effect options, duration, sound, advance timing, and apply to selected/all Screens. `studioTransitionModel` normalizes settings and `studioTransition` resolves runtime visuals; bulk edits use the session transitions route. |
| Animations | Preview, gallery, effect options, pane, painter, start/timing, order and advanced properties. Multiple effects can target one object, and the panel maintains order across elements. Click, with/after previous, object and media bookmarks feed `studioAnimationSequence` and `studioAnimationRuntime`. The catalog declares applicable effect families. |
| Slide Show and Review | Preview, Present and editor Fullscreen. Check, Issue Details, Rejected Feedback and Submit use `studioWorkflowApi.ts`. Open issue details to target a missing/invalid Screen or Gap Bridge. |
| Picture/Media Format | Change/reset picture, corrections, styles, layer order, selection pane, rotate, Fit, Fill and Crop. Non-destructive transforms persist in element content/style with original version bindings. |
| Shape Format | Edit shape and points, style, fill/outline/text formatting, accessibility, arrange/rotate and size. Text-bearing shapes share editing controls with text objects. |
| Table Design and Layout | Style options and presets, fills/borders/effects; insert/delete rows and columns, delete table, merge right, split cell, cell size/alignment. Styling and cell content are persisted in element JSON. Table build animation can reveal rows incrementally. |
| Diagram Design and Format | Add/promote/demote/move nodes, Text Pane and direction, layout, palettes/styles, reset and conversion, local fill and text colors, connectors, animation and accessibility. `smartDiagramModel.ts` owns the editable hierarchy and presentation settings. |
| Chart Design and Format | Chart type, visible chart elements, title, series colors, chart area, and alt text. `StudioChartElement` reads the structured dataset and settings. |
| 3D Model | Reset, Properties, preset views, alt text, order, selection, alignment/grouping, Pan & Zoom, Auto Rotate, and size. `Model3DViewer` and `model3DSettings.ts` apply controls to the resource, while canvas geometry controls the outer placement. |
| Gap Bridge, Simulation, Activity and Lab | Contextual bridge add/manage/rename/preview/delete and dedicated PCMB builders with template/filter and resource save/reset options. See the [builder and runtime guide](RESOURCES_AND_DELIVERY.md). |

### Compatibility and sample content

`layouts.ts` also exports pilot layouts and sample slides. These are sample/model references. The routed editor loads persisted layout rows and Screens, and its gallery uses `targetLayouts.ts`. PPTX fallback placeholders are actual conversion results flagged in the import report. Their contents remain dependent on the source object and chosen fallback.

## Clipboard and PowerPoint

| Feature | Implementation and outcomes |
| --- | --- |
| Native clipboard · Fully implemented for supported Studio elements | Copy/Cut expands groups and preserves order. Paste duplicates draft objects with new IDs and remapped groups while retaining version bindings. Paste modes depend on selection, and Format Painter transfers compatible presentation properties. Keyboard handlers preserve the active text/caret context. |
| Cross-application clipboard · Partial Office fidelity | `importing/adapters/clipboardAdapter.ts` prioritizes supported native/HTML/text/image/file representations, sanitizes markup, and reports unsupported content. `importPlanner`, resource planner and `clipboardCommitter` build editable elements and deduplicate/upload assets before applying to the Screen. Failure cleanup removes resources created by the failed commit when possible. Browser/OS representations determine what can be recovered. |
| Editable PPTX · Partial Office fidelity | `importing/ui/PptxImportDialog.tsx` uploads a `.pptx` for preflight, shows slide list and issues, and confirms selected slides, insertion position, source/destination formatting, fit/preserve, fallback, and animation preferences. `studioPptxImport.service.js` reads OOXML; shared `studioImportFoundation.service.js` validates normalized documents, maps into the 1920 × 1080 authoring space, deduplicates assets, and commits Screens/mappings. The backend limits the compressed upload to 100 MiB and applies additional package/normalized-document limits. Warnings cover approximations and unsupported objects. Picture fallback requires available source art; placeholder/skip behavior follows selection and converter support. |
| PPTX export · Partial | `studioPptxExport.service.js:exportImportedSessionPptx` works with retained imported PowerPoint source. It requires source references for every current Screen and a single shared retained deck. It uses `studioPptxTransitionCodec.service.js` to write applicable transition/hidden metadata. Treat it as a source-file-based export with limited round-trip changes. |

The normalized import model (`spectropy.import.v1`) has screen, element, resource, and issue records. The shared validator caps a document at 100 Screens, 2,000 elements per Screen, 1,000 resources, and 50 MiB per resource. Both canvas paths must preserve per-element freeform slot identity when restoring older imported objects. See [PowerPoint implementation audit](../teaching-studio/phase3-editable-pptx-import-audit.md) and [Clipboard audit](../teaching-studio/phase2-cross-application-clipboard-audit.md) for representative fidelity cases.
