CREATE TABLE tournament_state (
 id TEXT PRIMARY KEY NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0,
 data TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 changed_by TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE tournament_history (
 revision INTEGER PRIMARY KEY NOT NULL,
 data TEXT NOT NULL,
 created_at TEXT NOT NULL,
 changed_by TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE login_attempts (
 id TEXT PRIMARY KEY NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 expires_at INTEGER NOT NULL
);
