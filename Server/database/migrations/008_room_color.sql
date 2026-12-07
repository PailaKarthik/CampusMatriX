-- Per-room fill color for floor plans (hex, e.g. #3b82f6).
-- Lets creators color-code rooms (blue classrooms, orange stairs, teal lobbies).
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS color VARCHAR(9) DEFAULT NULL;
