-- Store a compass-style rotation (degrees, 0-359) for map components
-- and a curve bend offset (pixels) for bendable line/road components.
ALTER TABLE blocks ADD COLUMN IF NOT EXISTS rotation NUMERIC DEFAULT 0;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS rotation NUMERIC DEFAULT 0;
ALTER TABLE blocks ADD COLUMN IF NOT EXISTS curve NUMERIC DEFAULT 0;
