-- LAT-01: materialize immutable release summaries used by dashboard listings.
--
-- Stored generated columns keep the frozen manifest authoritative, derive values
-- for existing rows as part of the schema change, and require no application-side
-- summary generation during future publication.

BEGIN;

-- Fail cleanly instead of waiting indefinitely behind a long-running reader or
-- writer. Because this is transaction-local, a failure rolls back the complete
-- migration and does not affect later application connections.
SET LOCAL lock_timeout = '10s';

ALTER TABLE public.session_releases
  ADD COLUMN IF NOT EXISTS summary_session_title TEXT
    GENERATED ALWAYS AS (manifest_json #>> '{session,title}') STORED,
  ADD COLUMN IF NOT EXISTS summary_screen_count INTEGER
    GENERATED ALWAYS AS (
      CASE
        WHEN jsonb_typeof(manifest_json -> 'screens') = 'array'
          THEN jsonb_array_length(manifest_json -> 'screens')
        ELSE 0
      END
    ) STORED;

COMMENT ON COLUMN public.session_releases.summary_session_title IS
  'Stored dashboard title derived from the immutable release manifest.';
COMMENT ON COLUMN public.session_releases.summary_screen_count IS
  'Stored dashboard Screen count derived from the immutable release manifest.';

COMMIT;
