# Playmn Link (Paper plugin)

Connects a Minecraft server to Playmn: links it to an owner's account and reports players online.

- Paper 1.21+ (and Paper forks such as Purpur), Java 21.
- `/playmn link <code>`: link with the code from playmn.app → Servers → Connect (operators only).
- `/playmn status`, `/playmn unlink`.
- Reports players online every 30 seconds (`heartbeat-seconds` in `config.yml`).
- Keeps players banned on the Playmn network off the server: checked when they join, and anyone banned while online is kicked at the next heartbeat. Turn off with `enforce-network-bans: false`.
- Tracks playtime, blocks mined and mobs killed per player for leaderboards on your Playmn page (`track-stats`).
- Delivers Playmn store purchases: runs the item's console commands when the buyer is online, then reports back.
- Chat bridge (`chat-bridge`): in-game chat shows live on your Playmn page, `/g <message>` talks to every Playmn server, and players can chat into the game from the web as `[Web]`.
- Ranked: `/playmn match <winner> <loser> <mode> [score]` reports a duel result for Playmn ELO and tiers (turn on ranked hosting in the dashboard; call it from your duels plugin's end-of-match commands).
- Achievements: `/playmn award <player> <achievement>` for custom ones; stat goals unlock automatically.
- Staff heads-up when a player muted on Playmn or held by ranked integrity joins (owner setting).

## Build

```bash
cd plugin && gradle build
```

The jar is `build/libs/playmn-link-paper-<version>.jar`. Copy it to `public/download/playmn-link-paper.jar` to publish it on the site.

## Test against a local API

Start the API (`npm run dev:api` in the repo root), create a server and a link code in the dashboard, then:

```bash
gradle test -Dplaymn.api=http://localhost:8787 -Dplaymn.code=PLM-XXXX-XXXX
```
