ALTER TABLE account_access_events DROP CONSTRAINT account_access_events_action_check;
ALTER TABLE account_access_events ADD CONSTRAINT account_access_events_action_check CHECK (action IN (
  'creator_requested', 'creator_approved', 'creator_declined', 'creator_reopened',
  'admin_bootstrapped', 'admin_created', 'admin_granted'
));

CREATE INDEX users_creator_review_status_idx ON users (creator_status, id) WHERE role = 'creator';
