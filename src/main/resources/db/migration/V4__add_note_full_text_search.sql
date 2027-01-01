-- ==========================================
-- NoteMind AI: PostgreSQL Full-Text Search
-- ==========================================

-- 1. Add search_vector column if it doesn't exist
ALTER TABLE note
ADD COLUMN IF NOT EXISTS search_vector TSVECTOR;


-- 2. Create function to maintain search_vector
CREATE OR REPLACE FUNCTION update_note_search_vector()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A')
        || setweight(to_tsvector('english', COALESCE(NEW.content, '')), 'B');

    RETURN NEW;
END;
$$;


-- 3. Create trigger
DROP TRIGGER IF EXISTS trg_note_search_vector ON note;

CREATE TRIGGER trg_note_search_vector
BEFORE INSERT OR UPDATE OF title, content
ON note
FOR EACH ROW
EXECUTE FUNCTION update_note_search_vector();


-- 4. Backfill existing notes
UPDATE note
SET search_vector =
    setweight(to_tsvector('english', COALESCE(title, '')), 'A')
    || setweight(to_tsvector('english', COALESCE(content, '')), 'B')
WHERE search_vector IS NULL;


-- 5. Prevent NULL search vectors
ALTER TABLE note
ALTER COLUMN search_vector SET NOT NULL;


-- 6. Create GIN index
CREATE INDEX IF NOT EXISTS idx_note_search_vector_gin
ON note USING GIN (search_vector);


-- 7. Analyze table to update statistics
ANALYZE note;
