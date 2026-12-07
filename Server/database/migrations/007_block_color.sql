-- Per-element fill color for traced site-plan places (hex, e.g. #4f74ff).
-- Lets creators color-code the sheet (blue buildings, green trees, sand grounds).
ALTER TABLE blocks ADD COLUMN IF NOT EXISTS color VARCHAR(9) DEFAULT NULL;
