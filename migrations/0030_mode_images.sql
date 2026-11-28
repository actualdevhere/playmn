-- Pictures owners upload for their game modes (served at /api/site/<slug>/modes/<mode>.jpg).
CREATE TABLE mode_images (
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  mode_id TEXT NOT NULL,
  data TEXT NOT NULL,                -- data:image/jpeg;base64,…
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (server_id, mode_id)
);
