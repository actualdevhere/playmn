# Playmn plugin API

The Minecraft plugin (Paper, Velocity, …) talks to these endpoints. All bodies are JSON.

## Link a server

The owner opens **Dashboard → Connect** and gets a one-time code (valid 10 minutes). In the server console:
`/playmn link PLM-XXXX-XXXX`. The plugin then calls:

`POST /api/plugin/link`
```json
{ "code": "PLM-XXXX-XXXX", "platform": "Paper", "version": "Paper 1.21.4", "address": "play.example.net" }
```
→ `{ "server": { "id", "name" }, "apiKey": "pmk_…" }`. Store `apiKey` in the plugin config; it is shown once.

## Heartbeat

Every 30–60 seconds:

`POST /api/plugin/heartbeat` with header `Authorization: Bearer pmk_…`
```json
{ "playersOnline": 42, "version": "Paper 1.21.4" }
```
A server shows as online while heartbeats arrive (within 2 minutes).
