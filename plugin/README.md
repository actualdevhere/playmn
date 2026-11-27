# Playmn Link (Paper plugin)

Connects a Minecraft server to Playmn: links it to an owner's account and reports players online.

- Paper 1.21+ (and Paper forks such as Purpur), Java 21.
- `/playmn link <code>`: link with the code from playmn.app → Servers → Connect (operators only).
- `/playmn status`, `/playmn unlink`.
- Reports players online every 30 seconds (`heartbeat-seconds` in `config.yml`).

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
