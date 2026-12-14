# AI Classroom public session demos

The public navigation is exam → subject → chapter → session. Current Electricity currently contains 36 JEE sessions (18 concept and 18 problem solving) and 11 NEET sessions. Chemistry, Maths, and Biology remain marked as coming soon until approved sessions are provided.

The session HTML supplied in `SPECTROPY_JEE_CE_Sessions.zip` and `SPECTROPY_NEET_CE_Sessions.zip` was explicitly approved for public viewing. Its extracted copies live under `frontend/public/ai-classroom/demos/`; the session index is `frontend/src/pages/auth/aiClassroomSessions.json`. Any visitor can retrieve and inspect these public files. The JEE import corrects a copied `NEET COACHING PACK` cover label, without changing lesson interactions.

The two previously supplied **complete chapter** HTML files are stored in Supabase bucket `ai-classroom-originals` at `jee/physics/current-electricity/complete.html` and `neet/physics/current-electricity/complete.html`. That bucket is private. The original local files under `ai-classroom-browser/content/` remain Git ignored. Never copy them into `frontend/public` or link a public signed URL to them.

To replace or extend the Current Electricity session demos after public approval:

1. Run `npm ci` in `backend` if its authoring dependencies are missing.
2. From the repository root run `node frontend/scripts/import-ai-classroom-demos.mjs <approved-JEE-zip> <approved-NEET-zip>`.
3. Review the generated session index and files before committing. The importer rejects nested paths and unexpected file names; it excludes `00_START_HERE.html`.
4. Check the lesson controls in the isolated iframe, then build the frontend. The Vercel CSP sandbox also applies when a visitor opens a demo HTML URL directly, separating its scripts from application credentials.

The old `ai-classroom-browser/` service remains available for a future remote browser deployment. The public showcase runs the approved session demos in each visitor's browser and does not call that service.
