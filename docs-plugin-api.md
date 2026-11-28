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

## Chat bridge

Every ~2 seconds: `POST /api/plugin/chat` with the server key:
```json
{ "since": 0, "messages": [{ "name": "Steve", "text": "hi", "global": false, "staff": false }] }
```
`global: true` is `/g` (every Playmn server). Playmn stores what the owner's chat settings allow (links stripped from global chat always, the owner's blocked words, banned/muted Playmn accounts dropped) and answers with what to show in game since the cursor: global messages from other servers and `[Web]` messages sent from this server's Playmn page.
```json
{ "since": 1234, "messages": [{ "id": 1234, "channel": "global", "source": "game", "name": "Alex", "text": "gg", "server": "Cubiq" }], "settings": { "global": true, "slow": 0 } }
```
Send `since: 0` on the first call: Playmn starts from the newest message, so restarts don't replay history.

## Ranked matches

Servers with ranked hosting on (Playmn → Dashboard → Ranked hosting) report results:

`POST /api/plugin/match` with the server key:
```json
{ "winner": "Steve", "loser": "Alex", "mode": "Sword", "score": "3-1" }
```
Modes: Sword, Axe, Crystal, UHC, Pot, SMP, Mace. Reply: `{ "rated": true, "winner": { "rating": 1072, "delta": 19, "tier": "HT5" }, "loser": { … } }`,
or `{ "rated": false, "reason": "…" }` when the integrity check holds the match for review (same two players 6+ times in 24h, or a network-banned player).
In game this is `/playmn match <winner> <loser> <mode> [score]`, for duels plugins to run from the console at the end of a match.

## Achievements and staff warnings

`POST /api/plugin/award` with `{ "player": "Steve", "achievement": "Server Hero" }` (name or id) gives a custom achievement; `/playmn award <player> <name>` in game.
Stat-goal achievements (playtime / blocks / mobs) are granted automatically from heartbeat stats.

If the owner turned on "Warn staff about risky players", the heartbeat reply includes `"warn": [{ "name": "Alex", "reason": "…" }]` for online players worth a heads-up; the plugin tells staff (`playmn.staff`) once per player.
