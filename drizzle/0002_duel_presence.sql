ALTER TABLE duel_rooms ADD COLUMN chat TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE duel_rooms ADD COLUMN positions TEXT NOT NULL DEFAULT '[null,null]';
--> statement-breakpoint
CREATE TABLE duel_message_ids (
 code TEXT NOT NULL REFERENCES duel_rooms(code) ON DELETE CASCADE,
 id TEXT NOT NULL,
 PRIMARY KEY (code, id)
);
