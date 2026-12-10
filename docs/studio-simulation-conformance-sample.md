# Simulation conformance sample

Checked on 9 December 2026 on `feature/simulation-runtime-contract`.

| Package | Browser result | Reason |
| --- | --- | --- |
| Known-good two-step fixture | Pass | READY, ACK, forward/reverse steps, boundaries, and end restoration worked. |
| Deliberately broken fixture | Fail | READY arrived, but Next did not acknowledge. |
| Generated Physics Lab Pendulum | Pass | Five forward steps, reverse steps to zero, boundaries, and end restoration worked. |
| Uploaded Resource `S07_Quadratic_Equations_Session7.html`, version 1784 | Legacy / not protocol compatible | No Spectropy READY state. The package has its own `▶/◀` buttons and keyboard navigation through internal slides. |

The uploaded Resource was downloaded through the authorized original-version endpoint, inspected locally, and removed after the check. Upload inspection classified it as `legacy`. This is a package-level result; the complete LMS player handoff and hardware clicker workflow remain unverified.

Further inspection found 71 internal slides in version 1784. A trial bridge adapter was exercised in a browser but could not establish reliable per-command state or a final boundary, so that trial was removed. This version must remain unclassified as coordinated navigation until it passes an explicit migration or adapter conformance run. Its size and internal slide structure also require an authoring decision about whether it should remain one embedded presentation or be split into LMS screens.

## New SDK simulation in the LMS player

Draft test session: [Local player preview](http://localhost:5100/studio/player/167/preview). It has three LMS screens with three separate full-screen SDK simulations: force and motion (Resource 1769, version 1788, 3 steps), reflection of light (Resource 1768, version 1787, 5 steps), and a simple circuit (Resource 1770, version 1789, 4 steps). Their HTML is generated from the actual SDK by `frontend/scripts/build-simulation-navigation-demo.mjs`.

In a headless browser against the local frontend and cloud-backed draft session, on-screen Next advanced the first simulation through steps 1 and 2, then entered screen 2 at step 0. It advanced the second simulation through steps 1 to 4, then entered screen 3 at step 0. It advanced the third simulation through steps 1 to 3. Previous reversed those steps and re-entered screen 2 at step 4, then screen 1 at step 2. The entire path passed again with keyboard events for Page Down/Up, arrows, Space, Enter, and Backspace. This verifies step control and screen handoffs for three distinct SDK packages. A physical clicker was not available for this run.
