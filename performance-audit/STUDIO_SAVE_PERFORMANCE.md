# Studio Save Performance

The requested 1/10/25/50/100-element runtime matrix was not executed because no authorized Content Authorizer fixture and isolated mutable Studio session were available. Testing writes against the shared hosted database would risk real data.

| Elements | Query count | DB time | Transaction time | API time | Complete journey | Status |
|---:|---:|---:|---:|---:|---:|---|
| 1 | — | — | — | — | — | Not measured — no approved role account/fixture; local Supabase unavailable because Docker Desktop is not running |
| 10 | — | — | — | — | — | Not measured — no approved role account/fixture; local Supabase unavailable because Docker Desktop is not running |
| 25 | — | — | — | — | — | Not measured — no approved role account/fixture; local Supabase unavailable because Docker Desktop is not running |
| 50 | — | — | — | — | — | Not measured — no approved role account/fixture; local Supabase unavailable because Docker Desktop is not running |
| 100 | — | — | — | — | — | Not measured — no approved role account/fixture; local Supabase unavailable because Docker Desktop is not running |

Static Phase 1 evidence remains: the save code issues element, mapping, zoom-link and tag inserts sequentially inside a transaction. This is a credible scaling risk, not a measured performance result. Bulk insertion must not be implemented until the fixture matrix establishes actual impact.
