CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  verifier TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS linked_roblox_accounts (
  roblox_user_id TEXT PRIMARY KEY,
  username TEXT,
  display_name TEXT,
  profile_url TEXT,
  linked_at INTEGER NOT NULL
);
