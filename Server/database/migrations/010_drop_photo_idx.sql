-- Drop the rooms.photo_url btree index shipped in 009.
-- Photos are multi-MB data-URLs and Postgres btree index rows cap at 8KB,
-- so any photo save failed with "index row requires ... maximum size 8191".
-- Nothing queries by photo_url equality, so the index is pure cost.
DROP INDEX IF EXISTS rooms_photo_idx;
