-- For PostgreSQL deployments where Hibernate schema updates are disabled.
ALTER TABLE note ADD COLUMN IF NOT EXISTS enrichment_job uuid;
ALTER TABLE note ADD COLUMN IF NOT EXISTS enrichment_due timestamptz;
CREATE INDEX IF NOT EXISTS idx_note_enrichment_due ON note (enrichment_due);
