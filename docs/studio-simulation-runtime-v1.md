# Spectropy Simulation Runtime Protocol v1

This protocol lets a full-screen simulation share one Next/Previous control with the Spectropy presentation player. The player owns screen navigation; the simulation owns its internal steps and reports when it reaches a boundary.

The Spectropy Physics Lab export implements this contract for its procedure steps. Other first-party and uploaded simulations must expose their own meaningful step model; continuous animations and parameter controls do not become presentation steps automatically.

## Package manifest

An HTML simulation may declare its manifest in a `<script id="spectropy-simulation-manifest" type="application/json">` element. A ZIP package may instead include `spectropy-simulation.json` at its root. The server validates the manifest schema, entry point, protocol version, navigation mode, required capabilities, and persistence declaration when the Resource is uploaded.

```json
{
  "schema": "spectropy.simulation-package.v1",
  "version": 1,
  "entry_point": "index.html",
  "runtime": { "protocol": "spectropy.simulation", "version": 1 },
  "navigation": {
    "mode": "step",
    "capabilities": ["next", "previous", "end", "state", "acknowledged-commands"],
    "state_persistence": "in-memory"
  }
}
```

The server labels this declaration as `declared`, not as tested conformance. The player still validates the runtime READY message and correlated acknowledgements during playback. Packages without a manifest are accepted and classified as `legacy`; opaque packages can declare `mode: "opaque"` with `runtime: { "protocol": "none", "version": 0 }`, no capabilities, and `state_persistence: "none"`.

## Integrate the SDK

Import `installStudioSimulationRuntime` from `frontend/src/features/teaching-studio/components/studioSimulationRuntimeSdk.ts` in the simulation build. Install it after the simulation has initialized its state and navigation handlers:

```ts
const runtime = installStudioSimulationRuntime({
  getState: () => ({
    currentStep,
    totalSteps,
    canNext: currentStep < totalSteps,
    canPrevious: currentStep > 0,
    completed: currentStep === totalSteps,
  }),
  next: () => advanceSimulation(),
  previous: () => reverseSimulation(),
  goToStart: () => showFirstStep(),
  goToEnd: () => showLastStep(),
});

// Call after any user interaction that changes the internal step/state.
runtime.reportState();
```

The SDK announces `READY`, serializes host commands, and returns `ACK` with the updated state. Command IDs are deduplicated so retrying a timed-out message does not repeat an action. Call `dispose()` when tearing down the simulation.
`goToEnd` is required: when a teacher goes back to an earlier screen, the player restores its single simulation to the last step so the next Previous action reverses that simulation before leaving the screen. `goToStart` is optional.

## Message contract

Messages carry `protocol: "spectropy.simulation"` and `version: 1`.

- Runtime to player: `READY`, `STATE`, `ACK`, or `ERROR`. `READY` must advertise `next`, `previous`, and `end` capabilities.
- Player to runtime: `PROBE` requests a fresh `READY` state after the iframe loads. `COMMAND` carries a unique `commandId` and direction `next`, `previous`, `start`, or `end`.
- Every state reports `currentStep`, `totalSteps`, `canNext`, `canPrevious`, and `completed`.

The runtime must update its UI before acknowledging a navigation command. It should report a state after every internal interaction that affects navigation availability.

## Compatibility policy

### Browser conformance check

From the repository root, run `node scripts/check-simulation-conformance.mjs path/to/simulation.html` with Chrome installed (or set `SPECTROPY_TEST_BROWSER` to another Chromium executable). The check serves the HTML in a sandboxed iframe, waits for `READY`, and exercises every declared step in both directions. It checks command acknowledgements, both boundaries, and `end` restoration. It prints a JSON result and exits with a nonzero status on failure.

This is currently a developer command for single HTML packages. It does not yet inspect stored Resource versions, ZIP entry points, clicker key routing, or the full player screen handoff. A manifest declaration alone is never a conformance result. Upload-time automation and compatibility classification for existing Resources remain separate work.

- A resource using this SDK is eligible for coordinated simulation/screen navigation when it is the only visible full-screen executable resource on the screen.
- Existing HTML simulations without this protocol continue through the legacy runtime bridge. Their behavior may be limited when the LMS cannot infer reliable state.
- Do not add session names, resource IDs, JavaScript variable names, or DOM selectors to the player to make an individual legacy simulation compatible. If migration is not practical, package a resource-level adapter that implements this contract.
- A future upload validator should classify resources as protocol-compatible, legacy-compatible, adapter-required, or unsupported before authoring publication.
