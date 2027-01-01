-- No message text and no LINE user id: `people.id` is a keyed hash.
CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, lang TEXT, person_until INTEGER, asked_at INTEGER, hour_from INTEGER, hour_n INTEGER, told_at INTEGER, alert_at INTEGER, agreed INTEGER, seen INTEGER);
CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, at INTEGER);
CREATE TABLE IF NOT EXISTS counts (day TEXT, name TEXT, n INTEGER, PRIMARY KEY (day, name));
