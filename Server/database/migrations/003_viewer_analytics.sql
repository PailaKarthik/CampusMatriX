CREATE TABLE campus_view_events (
  id UUID PRIMARY KEY,
  visitor_id UUID NOT NULL,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  room_id INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('campus', 'room')),
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX campus_view_events_report_idx ON campus_view_events (viewed_at);
CREATE INDEX campus_view_events_project_idx ON campus_view_events (project_id, viewed_at);
CREATE INDEX campus_view_events_room_idx ON campus_view_events (room_id) WHERE room_id IS NOT NULL;
