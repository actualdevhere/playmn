-- Which browser each sign-in came from, for Settings → Connected (your devices; sign one out).
ALTER TABLE sessions ADD COLUMN ua TEXT;
