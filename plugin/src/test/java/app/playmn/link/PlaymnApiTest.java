package app.playmn.link;

import com.google.gson.JsonObject;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Runs the plugin's real HTTP client against a Playmn API.
 * Skipped unless -Dplaymn.api=<url> and -Dplaymn.code=<fresh link code> are given.
 */
class PlaymnApiTest {
    private final String base = System.getProperty("playmn.api", "");
    private final String code = System.getProperty("playmn.code", "");
    private final String banned = System.getProperty("playmn.banned", "");

    @Test
    void linksThenReportsPlayers() throws Exception {
        Assumptions.assumeFalse(base.isBlank() || code.isBlank(), "no API given");
        PlaymnApi api = new PlaymnApi(base, "test");

        JsonObject bad = new JsonObject();
        bad.addProperty("code", "PLM-0000-0000");
        PlaymnApi.Result wrong = api.post("/plugin/link", bad, null);
        assertFalse(wrong.ok());
        assertTrue(wrong.error().contains("expired"), wrong.error());

        JsonObject link = new JsonObject();
        link.addProperty("code", code);
        link.addProperty("platform", "Paper");
        link.addProperty("version", "Paper 1.21.4");
        link.addProperty("address", "play.plugin-test.mn");
        PlaymnApi.Result linked = api.post("/plugin/link", link, null);
        assertTrue(linked.ok(), linked.error());
        String key = linked.body().get("apiKey").getAsString();
        assertTrue(key.startsWith("pmk_"));

        JsonObject beat = new JsonObject();
        beat.addProperty("playersOnline", 7);
        beat.addProperty("version", "Paper 1.21.4");
        assertTrue(api.post("/plugin/heartbeat", beat, key).ok());
        assertEquals(401, api.post("/plugin/heartbeat", beat, "pmk_wrong").status());

        // Per-player stats are added up across heartbeats.
        JsonObject stats = new JsonObject();
        JsonObject steve = new JsonObject();
        steve.addProperty("playtime", 30);
        steve.addProperty("blocks", 12);
        steve.addProperty("mobs", 2);
        stats.add("StatSteve", steve);
        beat.add("stats", stats);
        assertTrue(api.post("/plugin/heartbeat", beat, key).ok());
        assertTrue(api.post("/plugin/heartbeat", beat, key).ok());
        beat.remove("stats");

        // Chat bridge: send one server line and one /g line; the cursor comes back.
        JsonObject chat = new JsonObject();
        chat.addProperty("since", 0);
        com.google.gson.JsonArray lines = new com.google.gson.JsonArray();
        JsonObject say = new JsonObject();
        say.addProperty("name", "ChatSteve");
        say.addProperty("text", "hello from the plugin test");
        say.addProperty("global", false);
        lines.add(say);
        JsonObject g = new JsonObject();
        g.addProperty("name", "ChatSteve");
        g.addProperty("text", "global hi, visit evil-free-ranks.xyz now");
        g.addProperty("global", true);
        lines.add(g);
        chat.add("messages", lines);
        PlaymnApi.Result cr = api.post("/plugin/chat", chat, key);
        assertTrue(cr.ok(), cr.error());
        assertTrue(cr.body().get("since").getAsLong() > 0);
        assertTrue(cr.body().getAsJsonObject("settings").has("global"));

        // Ranked: refused until the owner turns on ranked hosting; with -Dplaymn.ranked=1 (hosting on) a result is rated.
        JsonObject match = new JsonObject();
        match.addProperty("winner", "RankA");
        match.addProperty("loser", "RankB");
        match.addProperty("mode", "sword");
        match.addProperty("score", "3-1");
        PlaymnApi.Result mr = api.post("/plugin/match", match, key);
        if (System.getProperty("playmn.ranked", "").isBlank()) {
            assertEquals(403, mr.status());
        } else {
            assertTrue(mr.ok(), mr.error());
            assertTrue(mr.body().get("rated").getAsBoolean());
            assertTrue(mr.body().getAsJsonObject("winner").get("delta").getAsInt() > 0);
            assertTrue(mr.body().getAsJsonObject("loser").get("delta").getAsInt() < 0);
        }

        // Store deliveries: with -Dplaymn.order=<paid order's buyer name>, the heartbeat hands it over and /plugin/delivered acks it.
        String buyer = System.getProperty("playmn.buyer", "");
        if (!buyer.isBlank()) {
            com.google.gson.JsonArray online = new com.google.gson.JsonArray();
            online.add(buyer);
            beat.add("players", online);
            PlaymnApi.Result r = api.post("/plugin/heartbeat", beat, key);
            var deliver = r.body().getAsJsonArray("deliver");
            assertEquals(1, deliver.size(), r.body().toString());
            JsonObject order = deliver.get(0).getAsJsonObject();
            assertEquals(buyer, order.get("player").getAsString());
            assertTrue(order.getAsJsonArray("commands").get(0).getAsString().contains("{player}"));
            JsonObject ack = new JsonObject();
            com.google.gson.JsonArray ids = new com.google.gson.JsonArray();
            ids.add(order.get("id").getAsString());
            ack.add("ids", ids);
            assertTrue(api.post("/plugin/delivered", ack, key).ok());
            assertEquals(0, api.post("/plugin/heartbeat", beat, key).body().getAsJsonArray("deliver").size());
            beat.remove("players");
        }

        // Network bans: the join check and the heartbeat's kick list (needs -Dplaymn.banned=<a banned Playmn name>).
        if (!banned.isBlank()) {
            JsonObject who = new JsonObject();
            who.addProperty("name", banned.toUpperCase());
            PlaymnApi.Result check = api.post("/plugin/check", who, key);
            assertTrue(check.ok(), check.error());
            assertTrue(check.body().get("banned").getAsBoolean());
            assertTrue(check.body().get("message").getAsString().contains("banned"));
            who.addProperty("name", "SomeoneFine");
            assertFalse(api.post("/plugin/check", who, key).body().get("banned").getAsBoolean());

            com.google.gson.JsonArray online = new com.google.gson.JsonArray();
            online.add("SomeoneFine");
            online.add(banned);
            beat.add("players", online);
            PlaymnApi.Result kicked = api.post("/plugin/heartbeat", beat, key);
            assertEquals(1, kicked.body().getAsJsonArray("kick").size());
            assertEquals(banned, kicked.body().getAsJsonArray("kick").get(0).getAsJsonObject().get("name").getAsString());
        }
    }
}
