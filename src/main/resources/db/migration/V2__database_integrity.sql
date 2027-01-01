-- ==========================================
-- V2: DATABASE INTEGRITY
-- ==========================================

-- 1. Refresh token constraints
ALTER TABLE refresh_token
    ALTER COLUMN token SET NOT NULL,
    ALTER COLUMN user_id SET NOT NULL,
    ALTER COLUMN expiry_date SET NOT NULL;

-- 2. Ensure folder belongs to a specific user
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'uk_folder_id_user'
          AND conrelid = 'folder'::regclass
    ) THEN
        ALTER TABLE folder ADD CONSTRAINT uk_folder_id_user UNIQUE (id, user_id);
    END IF;
END $$;

-- 3. Ensure note cannot reference another user's folder
ALTER TABLE note
    DROP CONSTRAINT IF EXISTS fk_note_folder;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_note_folder_owner'
          AND conrelid = 'note'::regclass
    ) THEN
        ALTER TABLE note
            ADD CONSTRAINT fk_note_folder_owner
            FOREIGN KEY (folder_id, user_id)
            REFERENCES folder (id, user_id);
    END IF;
END $$;

-- 4. Ensure note ownership can be referenced by quiz
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'uk_note_id_user'
          AND conrelid = 'note'::regclass
    ) THEN
        ALTER TABLE note ADD CONSTRAINT uk_note_id_user UNIQUE (id, user_id);
    END IF;

    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_quiz_note'
          AND conrelid = 'quiz'::regclass
    ) THEN
        ALTER TABLE quiz DROP CONSTRAINT fk_quiz_note;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_quiz_note_owner'
          AND conrelid = 'quiz'::regclass
    ) THEN
        ALTER TABLE quiz
            ADD CONSTRAINT fk_quiz_note_owner
            FOREIGN KEY (note_id, user_id)
            REFERENCES note (id, user_id);
    END IF;
END $$;

-- 5. Quiz question count validation
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_quiz_question_count'
          AND conrelid = 'quiz'::regclass
    ) THEN
        ALTER TABLE quiz
            ADD CONSTRAINT chk_quiz_question_count
            CHECK (question_count > 0);
    END IF;
END $$;

-- 6. Define deletion behaviour
ALTER TABLE note_tags DROP CONSTRAINT IF EXISTS fk_note_tags_note;
ALTER TABLE note_tags
    ADD CONSTRAINT fk_note_tags_note
    FOREIGN KEY (note_id) REFERENCES note(id) ON DELETE CASCADE;

ALTER TABLE note_tags DROP CONSTRAINT IF EXISTS fk_note_tags_tag;
ALTER TABLE note_tags
    ADD CONSTRAINT fk_note_tags_tag
    FOREIGN KEY (tag_id) REFERENCES tag(id) ON DELETE CASCADE;

ALTER TABLE flash_card DROP CONSTRAINT IF EXISTS fk_flash_card_note;
ALTER TABLE flash_card
    ADD CONSTRAINT fk_flash_card_note
    FOREIGN KEY (note_id) REFERENCES note(id) ON DELETE CASCADE;

ALTER TABLE folder DROP CONSTRAINT IF EXISTS fk_folder_user;
ALTER TABLE folder
    ADD CONSTRAINT fk_folder_user
    FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

ALTER TABLE note DROP CONSTRAINT IF EXISTS fk_note_user;
ALTER TABLE note
    ADD CONSTRAINT fk_note_user
    FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

ALTER TABLE refresh_token DROP CONSTRAINT IF EXISTS fk_refresh_token_user;
ALTER TABLE refresh_token
    ADD CONSTRAINT fk_refresh_token_user
    FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE;

-- 7. Username case-insensitive uniqueness
CREATE UNIQUE INDEX IF NOT EXISTS uk_app_users_username_lower
    ON app_users (LOWER(username));

-- 8. Additional tag lookup index
CREATE INDEX IF NOT EXISTS idx_note_tags_tag
    ON note_tags (tag_id);
