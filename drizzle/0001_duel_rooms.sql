CREATE TABLE duel_rooms (
 code TEXT PRIMARY KEY NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0,
 host_hash TEXT NOT NULL,
 guest_hash TEXT,
 data TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX duel_rooms_expiry ON duel_rooms (expires_at);
