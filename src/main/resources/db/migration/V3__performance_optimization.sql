-- ==========================================
-- V3: PERFORMANCE OPTIMIZATION
-- ==========================================

-- 1. Remove redundant refresh token index
DROP INDEX IF EXISTS idx_refresh_token_revoked;

-- 2. Index refresh tokens by user
CREATE INDEX IF NOT EXISTS idx_refresh_token_user
    ON refresh_token (user_id);

-- 3. Optimize active refresh token lookups
CREATE INDEX IF NOT EXISTS idx_refresh_token_active
    ON refresh_token (user_id, expiry_date)
    WHERE revoked = FALSE;

-- 4. Optimize note listing by user and update time
CREATE INDEX IF NOT EXISTS idx_note_user_updated
    ON note (user_id, updated_at);

CREATE INDEX IF NOT EXISTS idx_note_folder
    ON note (folder_id);

-- 5. Analyze tables to update query planner statistics
ANALYZE app_users;
ANALYZE folder;
ANALYZE tag;
ANALYZE note;
ANALYZE note_tags;
ANALYZE flash_card;
ANALYZE quiz;
ANALYZE refresh_token;