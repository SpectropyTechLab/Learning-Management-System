# Programme SCORM course viewers

The programme detail shelves open extracted SCORM course viewers from these paths:

- `spark/concept/index.html`
- `spark/workbook/index.html`
- `catalyst/concept/index.html`
- `catalyst/workbook/index.html`
- `future-foundation/concept/index.html`
- `future-foundation/workbook/index.html`
- `maestro/concept/index.html`
- `maestro/workbook/index.html`

Each folder must contain the extracted contents of its corresponding SCORM package, with all referenced assets and scripts kept in their original relative locations. Only Concept Book and Student Workbook are shown for these four programmes. Pioneer and Techno-Customized do not have programme material cards.

Upload the original ZIP packages to `frontend/landing-source/programme-ebooks/` (outside the public web directory). Once the ZIPs are available, inspect each manifest and extract its files into the matching viewer folder above. The card opens the SCORM launch page; it does not link to or download the ZIP.
