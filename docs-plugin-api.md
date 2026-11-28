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
{ "playersOnline": 42, "version": "Paper 1.21.4", "players": ["Steve", "Alex"],
  "stats": { "Steve": { "playtime": 30, "blocks": 12, "mobs": 2 } } }
```
A server shows as online while heartbeats arrive (within 2 minutes).
`stats` holds what each player did since the last accepted heartbeat (playtime in seconds); Playmn adds it to the server's leaderboards.
The reply lists anyone in `players` who is banned on the Playmn network, so the plugin can kick them:
```json
{ "ok": true, "kick": [{ "name": "Alex", "reason": "Cheating", "until": 1798000000000, "message": "You are banned from the Playmn network until 2026-12-28. Reason: Cheating" }] }
```

## Ban check on join

`POST /api/plugin/check` with the same `Authorization` header, from `AsyncPlayerPreLoginEvent`:
```json
{ "name": "Alex" }
```
Reply: `{ "banned": false }` or `{ "banned": true, "reason": "…", "until": 1798000000000 | null, "message": "…" }`.
Playmn names are Minecraft names (case-insensitive). If Playmn can't be reached, let the player in.

## Store deliveries

The heartbeat reply also carries paid store orders for players in `players` who are online:
```json
{ "deliver": [{ "id": "…", "player": "Steve", "commands": ["lp user {player} parent add vip"] }] }
```
Run each command from the console with `{player}` (and `{uuid}`) replaced, then acknowledge:

`POST /api/plugin/delivered` with the server key and `{ "ids": ["…"] }`. Unacknowledged orders come back on the next heartbeat, so keep a local "already ran" set to avoid running them twice.
