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

## Mathematical Tools in JEE and NEET

Both Physics pathways list the Mathematical Tools chapter. They share the session index `frontend/src/pages/auth/mathematicalToolsSessions.json`, while each course serves its own public HTML copy from `frontend/public/ai-classroom/demos/{jee,neet}/physics/mathematical-tools/`. Session 1 is `session-1.html` (Proportions and Variations). Its KaTeX fonts are served from the shared `frontend/public/ai-classroom/demos/fonts/` folder. To add another session to both courses, put its approved HTML in both course folders and add one entry to the shared JSON index. Keep the chapter ID and folder name as `mathematical-tools`; changing only the visible chapter title does not change the URL.

## Laws of Motion in JEE and NEET

Both Physics pathways also list Laws of Motion. Session 1 is the supplied `NL-1_FBD_Newtons_Laws.html`, published as `session-1.html` in each course's `frontend/public/ai-classroom/demos/{jee,neet}/physics/laws-of-motion/` folder. The shared session index is `frontend/src/pages/auth/lawsOfMotionSessions.json`. Add future approved sessions to both folders and the index using the same file name in each course.

## Future Foundation

Future Foundation appears before JEE and NEET. Its navigation is grade (5–10) → subject (Physics, Chemistry, Maths or Biology) → chapter → session. The supplied Maths HTML packages currently populate Addition and Subtraction (Grade 5, 5 sessions), Knowing Our Numbers (Grade 6, 7), Integers (Grade 7, 7), Exponents and Powers (Grade 8, 7), and Real Numbers (Grade 9, 8). Grade 10 and the other subjects remain empty until their chapter/session files are provided.

The session HTML under `frontend/public/ai-classroom/demos/future-foundation/` is public showcase content and can be inspected by visitors. Do not place private source material there. The generated index is `frontend/src/pages/auth/futureFoundationSessions.json`.

To replace these sessions after reviewing their public content, run `node frontend/scripts/import-future-foundation-demos.mjs <grade-5-zip> <grade-6-zip> <grade-7-zip> <grade-8-zip> <grade-9-zip>` from the repository root. The importer requires flat, grade-matched HTML filenames and rejects other entries. The session viewer reuses the same isolated iframe and Vercel CSP sandbox as the JEE/NEET demos.
