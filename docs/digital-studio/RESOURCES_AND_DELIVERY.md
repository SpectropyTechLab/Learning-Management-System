# Resources, review, and playback

[Developer guide](DEVELOPER_DOCUMENTATION.md) · [Authoring](AUTHORING.md) · [API](API.md) · [Data model](DATA_MODEL.md)

## Library and asset discovery

Resources are reusable objects. A version holds one immutable original or external link plus runtime and presentation metadata. An element or usage pins a version. Adding a new version updates the Library's latest pointer; existing placements and prior releases resolve their pinned version.

| Feature and status | Workflow, controls, and implementation |
| --- | --- |
| My Resources · Fully implemented | `StudioResourceLibraryPage` switches between My Resources and Discover Assets and exposes Add Resource. `components/resources/ResourceLibrary` provides debounced search, resource-type filtering, grid/list view, and paging. Sort by recently updated, newest, name in either direction, or type. Item actions include preview, rename, and delete. `StudioResourceDetailsPage` exposes preview, rename, versions, add version, original download, usages and deletion. Usage rows navigate to the affected Session/Screen. |
| Upload and place · Fully implemented for supported inputs | `ResourceUploadModal` takes type/name/description, file or external URL, and relevant metadata/entry point. The editor also opens filtered upload and From Resource panes. `studioResources.service.js` accepts image, video, audio, animation, simulation, external link, HTML, ZIP, SCORM, presentation, 3D and document types. It validates type and source, stores bytes with size/hash metadata, creates the version, and advances the pointer transactionally with the resource update. Placement adds an element bound to the selected version. |
| Delete Resource · Fully implemented with usage guard | `DeleteResourceModal` loads draft and published usage blockers. The service checks mappings and frozen release references, refuses deletion when in use, and cleans up Storage for unreferenced versions. Review usage before removing placements and retrying. |
| Discover Assets · Fully implemented subject to provider availability | `AssetCatalogPanel` searches by query, provider, kind and composition, previews individual assets, displays license/attribution and imports the selected asset. `studioAssetCatalog.service.js` implements Bioicons, SciDraw, Kitbitz, Fluent Emoji, Animated Noto Emoji, Poly Haven, Open Peeps and Open Doodles adapters. Import re-resolves provider identity and uses allowed source/license rules to create a version; placement can then use the imported asset. |
| Media and object previews · Partial by format | `StudioResourcePlayer`, `StudioResourceFrames`, `EmbeddedObjectViewer`, and `Model3DViewer` choose playback by type. Native browser media, selected document/embedded object projections, and 3D are distinct paths. GLB and packaged GLTF with dependencies are supported; loose GLTF is rejected. Original download remains useful for unsupported/partially rendered formats. External framing depends on the remote host. |

`backend/services/studioPackageInspection.service.js:inspectRuntimePackage` prepares browser HTML, ZIP, simulations and SCORM. The upload route caps multipart Resource files at 250 MiB and package inspection imposes separate expansion limits. `studioResourceRuntime.service.js:createRuntimeLaunch` builds an authorized launch descriptor, and `loadRuntimeAsset` resolves token-authorized package bytes. Runtime frames use short-lived launch paths and versioned package assets. Keep the original, inspected manifest, and entry point aligned during changes.

## Simulations, Labs, and Activities

These authoring workflows are fully implemented for checked-in project formats and supported templates. Browser/runtime compatibility varies by format. Authors require an editable Session and target Screen. Builder state is local until the author inserts an output or updates a Resource.

| Workspace | Controls and persistence |
| --- | --- |
| Simulation | Permanent Simulation ribbon offers Open Simulation Creator, Edit Current Simulation, Resource Library, Physics/Chemistry/Biology/Mathematics, topic selection, and quick-start templates. `PhysicsSimulationStudio.tsx`, `components/physics-runtime/`, `simulationStudioModel.ts`, and the catalog model manage scene/project editing, preview, object/variable/equation data and supported JSON import/export. `insertSimulation` exports an HTML runtime, uploads a version, and binds the Screen element. Editing a placed simulation has insertion/update paths and can create a new version. |
| Lab | Open/Edit Current Lab, Update Resource Library, Reset to Resource, Lab Resource Library, subject selection, class/topic filters, and quick-start templates. The four `*LabStudio`, `*LabModel`, and `*LabExport` families load subject runtime/catalog files, edit the project and its procedure, and export self-contained HTML for insertion. Screen data retains project/version binding. Update Library uses version append; Reset to Resource restores the linked project. `simulation-catalog/data` and `frontend/public/studio-labs/` hold generated catalogs/runtimes; the subject extract scripts live under `frontend/scripts/`. |
| Activity | Build an Activity, Edit Current Activity, Activity Resources and quick-start options. `ActivityBuilderStudio` edits template content, scenes/layouts and scoring, then previews or exports HTML through `activityExport.ts`. `activityScoring.ts` applies correct and negative marks on scored submissions. `ActivityPlayerFrame`, the bundled player, and `ActivityPrototypeGames` implement interactive playback. Activity authoring produces a Resource/version; it has no separate LMS gradebook persistence verified in this module. |

Supported activity types in `activityBuilderModel.ts` are `mcq`, `tf`, `ar`, `numeric`, `match`, `sort`, `order`, `blanks`, `anagram`, `flash`, `wheel`, `label`, `sim`, `crossword`, `wordsearch`, `hangman`, `whack`, `balloon`, `maze`, and `hotspot`. The catalog components define the current built-in subject template lists. Labs retain editable project/configuration and render through subject runtimes; authors should test independently exported output and playback after saving.

### Runtime navigation

`studioSimulationNavigation` and `studioSimulationRuntimeProtocol` coordinate clicker/keyboard directions and eligible embedded simulation steps. Automatic ownership requires a single full-canvas executable simulation or its explicit supported metadata equivalent. Compatibility/ready checks and correlated acknowledgements gate dispatch, and the blocked direction returns navigation control to the presentation. The SDK handles repeated command IDs. The host may run animation builds or move to another Screen when the embedded runtime relinquishes control. Inspect the [versioned protocol](../studio-simulation-runtime-v1.md) and `test-assets/studio-simulation-navigation-*.html` when adding a package adapter.

## Review, publication, and revision

**Fully implemented in source.** Authors run Check and Submit from the editor, then open the Review Queue and Session review screen. Its tabs are Awaiting review, Ready to publish, and Published. The review detail has plan, script and Screen tabs, a read-only canvas, validation warnings, and rejection feedback. Approve accepts an optional comment; Reject requires feedback. Publish is available for approved/valid content. The Session Library opens release history. Start Session Update returns applicable submitted, approved, or published Sessions to draft; published releases remain available.

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> submitted: submit valid content
  rejected --> submitted: resubmit valid content
  rejected --> draft: save content changes
  submitted --> rejected: reject with comment
  submitted --> approved: approve validated revision
  approved --> published: create immutable release
  submitted --> draft: revise
  approved --> draft: revise
  published --> draft: revise for a later release
```

`studioSessionWorkflow.service.js:validateContent` requires a Session Plan and a main Screen, and blocks invalid child bridges and unavailable external bridge targets. Missing per-Screen scripts generate warnings unless the legacy script source applies. `submitSession` records validation and moves to submitted. `reviewSession` validates again, binds the review to the exact validation and revision, and records the decision. `studioReleases.service.js:publishSessionRelease` checks current approval and creates the numbered release and manifest in one publication transaction. The manifest includes ordered Screen content, pinned resource versions, relevant document references/content, sections/Zoom and Gap Bridges. Renders and file access are projected for the viewer's role and scope.

```mermaid
sequenceDiagram
  actor Author
  actor Staff
  participant Work as Workflow service
  participant Releases as Release service
  participant DB as PostgreSQL
  Author->>Work: Check, submit, approve
  Work->>DB: Persist exact validation and authorization
  Author->>Releases: Publish
  Releases->>DB: Lock, verify, insert numbered snapshot
  Staff->>Releases: Read scoped numbered release
  Releases-->>Staff: Project manifest
  Staff->>Releases: Request pinned resource or teaching material
  Releases-->>Staff: Scoped bytes, signed preview or launch descriptor
```

## Dashboard, player, and navigation features

| Feature and status | Workflow and runtime behavior |
| --- | --- |
| Dashboard · Fully implemented | `StudioDashboardPage` lists available published Sessions and author chapter rollups where applicable. Search “Sessions or topics”, filter by program, grade, subject, and chapter, expand chapter groups, and open a release. Author quick actions come from the role-specific shell. Lists are scope-checked by `listPublishedSessions` and `listPublishedChapters`. |
| Author preview and audience window · Fully implemented with browser requirements | Preview uses the draft player projection. Present saves outstanding changes before using an audience view from the editor. The editor can stay open with audience controls and its own fullscreen workspace. Popup support and same-origin messaging affect the flow. |
| Published Session Player · Fully implemented | `StudioSessionPlayerPage` loads a specific release; it renders `PublishedCanvas` with native visuals or pinned Resource components. Previous/next, slide list, hidden Screen behavior, build/trigger cues, fullscreen, display zoom, blank black/white screen, shortcut help and clicker inputs steer presentation. Navigation uses visible Screens for the linear path. Prepared adjacent Screens and resource metadata minimize transitions. |
| Teacher presentation and materials · Fully implemented | From the player, open materials/plan and supported documents. Teacher Presenter Mode shows current/next Screen, animation step, narration and presenter notes. A separate audience window syncs with `BroadcastChannel`; teacher-only content comes from the presenter-data route. Pointer, laser, pen, highlighter, eraser and annotation undo/clear use local per-Screen state. |
| Zoom and sections · Fully implemented for supported targets | An author inserts Screen, Section or Summary Zoom links and chooses targets/return behavior. In playback, selecting a Zoom navigates to the configured Screen or section sequence, then supports returning to the origin. `screen_sections`, `screen_section_members`, and `screen_zoom_links` are normalized in draft and incorporated into the release projection. |
| Gap Bridge · Fully implemented for child and external published targets | In the contextual editor pane, add an owned blank child or search a published target by curriculum, tags, taxonomy and search. Authors can open, rename, delete, reorder and move owned children. Children stay off the main rail. External Screens open as release-specific read-only views. In the player, choose a bridge and Return to parent Screen; the parent stays mounted so local runtime state can survive. |
| Published discovery and Branching · Implemented discovery and player; persistent branch API separate | `StudioBranchDiscoveryPanel` and `studioDiscoveryApi.ts` filter Sessions, Screens and Resources and resolve discovery destinations. The player hosts a discovery detour with return. `studioBranchRuntime.service.js` separately exposes teacher-owned persisted runs and checkpoints with saved origin/state and explicit complete/abandon. No component call to the branch-run mutation adapters was verified in this review. |
| SCORM · Partial standard coverage | Supported package manifests identify 1.2 or 2004 SCO launch targets. `studioScormRuntime.service.js` creates/resumes attempts, normalizes tracked CMI data, commits state, and navigates SCOs. `StudioResourcePlayer` and runtime frames load the launch and wire the bridge. Supported fixtures cover single/multi-SCO; do not assume full standards sequencing or LMS-wide grade integration. |
| Student delivery · Unimplemented | Current routes expose staff release/player projections. A student-safe player, student-scoped release policy and assessment integration would need their own contracts. |

For a child bridge, `studioGapBridges.service.js` enforces same Session ownership and one parent. External resolution uses the source release bridge metadata and the latest visible same-tenant destination release with the intended Screen. This differs from the immutable original source snapshot. If that Screen disappears from the new target release, surface the unavailable state and return to the parent. `assertPinnedPublishedResourceAccess` additionally checks the resolved Screen's versions when the client supplies source-release and bridge context.
