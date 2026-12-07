ALTER TABLE users
  ADD COLUMN IF NOT EXISTS creator_status VARCHAR(20),
  ALTER COLUMN role DROP DEFAULT,
  DROP CONSTRAINT IF EXISTS users_role_check,
  DROP CONSTRAINT IF EXISTS users_creator_status_check;

UPDATE users
SET creator_status = CASE role
  WHEN 'creator' THEN 'approved'
  WHEN 'pending_creator' THEN 'pending'
  WHEN 'student' THEN 'unrequested'
END,
role = 'creator'
WHERE role IN ('student', 'pending_creator') OR (role = 'creator' AND creator_status IS NULL);

ALTER TABLE users
  ADD CONSTRAINT users_role_check CHECK (role IN ('creator', 'admin')),
  ADD CONSTRAINT users_creator_status_check CHECK (
    (role = 'admin' AND creator_status IS NULL)
    OR (role = 'creator' AND creator_status IS NOT NULL
      AND creator_status IN ('unrequested', 'pending', 'approved', 'declined'))
  );

CREATE INDEX users_pending_creator_idx ON users (created_at, id)
  WHERE role = 'creator' AND creator_status = 'pending';

CREATE TABLE account_access_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action VARCHAR(24) NOT NULL CHECK (action IN (
    'creator_requested', 'creator_approved', 'creator_declined',
    'admin_bootstrapped', 'admin_created', 'admin_granted'
  )),
  actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  subject_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX account_access_events_subject_idx ON account_access_events (subject_user_id, id DESC);
CREATE INDEX account_access_events_actor_idx ON account_access_events (actor_user_id, id DESC);

CREATE TABLE auth_sessions (
  id UUID PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMPTZ NOT NULL CHECK (expires_at > created_at)
);

CREATE INDEX auth_sessions_user_expires_idx ON auth_sessions (user_id, expires_at);
CREATE INDEX auth_sessions_expiry_idx ON auth_sessions (expires_at);
