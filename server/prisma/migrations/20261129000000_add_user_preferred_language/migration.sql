-- Add the saved UI language to users.
-- The client picks this on first-run language selection and the backend uses it
-- to localize push/SMS notification content (en | te | hi).
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "preferredLanguage" VARCHAR(4);
