-- Campus sheet orientation (degrees clockwise from north, 0-359).
-- Captured from the satellite picker's rotation when the campus square is framed,
-- so the viewer can present the same orientation and keep live GPS aligned.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS orientation_deg NUMERIC DEFAULT 0;
