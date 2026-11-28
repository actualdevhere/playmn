package app.playmn.link;

import com.google.gson.JsonObject;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.NamedTextColor;
import org.bukkit.Bukkit;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabExecutor;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.AsyncPlayerPreLoginEvent;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.entity.EntityDeathEvent;
import io.papermc.paper.event.player.AsyncChatEvent;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.scheduler.BukkitTask;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Locale;
import java.util.logging.Level;

/** Links this server to Playmn, reports players online and keeps network-banned players out. */
public final class PlaymnLink extends JavaPlugin implements TabExecutor, Listener {
    /** Recent join checks: name -> (kick message or "" if allowed, time checked). Saves a request on quick rejoins. */
    private final Map<String, Map.Entry<String, Long>> checked = new ConcurrentHashMap<>();
    /** Stats gathered since the last successful heartbeat: name -> {playtime seconds, blocks, mobs}. */
    private final Map<String, long[]> pending = new ConcurrentHashMap<>();
    private volatile long lastTick = System.currentTimeMillis();
    /** Store orders already run here but not yet acknowledged by Playmn, so a slow ack never runs them twice. */
    private final java.util.Set<String> delivered = ConcurrentHashMap.newKeySet();
    /** Chat waiting to go to Playmn, and the cursor for what we've already shown from Playmn. */
    private final java.util.concurrent.ConcurrentLinkedQueue<JsonObject> chatOut = new java.util.concurrent.ConcurrentLinkedQueue<>();
    private volatile long chatSince = 0;
    private volatile boolean chatGlobal = true;
    private final Map<String, Long> lastGlobal = new ConcurrentHashMap<>();
    private BukkitTask chatTask;
    /** Players staff were already warned about this session. */
    private final java.util.Set<String> warned = ConcurrentHashMap.newKeySet();
    private PlaymnApi api;
    private BukkitTask heartbeat;
    private volatile Instant lastReport;
    private volatile String lastError;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        api = new PlaymnApi(getConfig().getString("api-url", "https://playmn.playmn.workers.dev"), getPluginMeta().getVersion());
        var g = getCommand("g");
        if (g != null) g.setExecutor(this);
        var rep = getCommand("report");
        if (rep != null) { rep.setExecutor(this); rep.setTabCompleter(this); }
        var cmd = getCommand("playmn");
        if (cmd != null) {
            cmd.setExecutor(this);
            cmd.setTabCompleter(this);
        }
        if (apiKey().isBlank()) {
            getLogger().info("Not linked yet. Get a code at playmn.app (Servers → Connect), then run /playmn link <code>.");
        }
        getServer().getPluginManager().registerEvents(this, this);
        startHeartbeat();
        // Chat sync every 2 seconds (off the main thread).
        chatTask = Bukkit.getScheduler().runTaskTimerAsynchronously(this, this::syncChat, 40L, 40L);
    }

    @Override
    public void onDisable() {
        if (heartbeat != null) heartbeat.cancel();
        if (chatTask != null) chatTask.cancel();
    }

    private String apiKey() {
        return getConfig().getString("api-key", "");
    }

    private void startHeartbeat() {
        if (heartbeat != null) heartbeat.cancel();
        long seconds = Math.max(15, getConfig().getLong("heartbeat-seconds", 30));
        heartbeat = Bukkit.getScheduler().runTaskTimerAsynchronously(this, this::sendHeartbeat, 20L, seconds * 20L);
    }

    private void sendHeartbeat() {
        String key = apiKey();
        if (key.isBlank()) return;
        JsonObject body = new JsonObject();
        body.addProperty("playersOnline", Bukkit.getOnlinePlayers().size());
        body.addProperty("version", serverVersion());
        com.google.gson.JsonArray names = new com.google.gson.JsonArray();
        long nowMs = System.currentTimeMillis();
        long secs = Math.min(600, Math.max(0, (nowMs - lastTick) / 1000));
        lastTick = nowMs;
        for (Player p : Bukkit.getOnlinePlayers()) {
            names.add(p.getName());
            if (secs > 0) bump(p.getName(), 0, secs);
        }
        body.add("players", names);
        // Send a snapshot; subtract it only once Playmn has it, so nothing is lost or counted twice.
        Map<String, long[]> sent = new java.util.HashMap<>();
        JsonObject stats = new JsonObject();
        pending.forEach((name, v) -> {
            long[] copy = v.clone();
            if (copy[0] == 0 && copy[1] == 0 && copy[2] == 0) return;
            sent.put(name, copy);
            JsonObject o = new JsonObject();
            o.addProperty("playtime", copy[0]);
            o.addProperty("blocks", copy[1]);
            o.addProperty("mobs", copy[2]);
            stats.add(name, o);
        });
        if (getConfig().getBoolean("track-stats", true)) body.add("stats", stats);
        try {
            PlaymnApi.Result res = api.post("/plugin/heartbeat", body, key);
            if (res.ok()) {
                lastReport = Instant.now();
                lastError = null;
                sent.forEach((name, v) -> pending.computeIfPresent(name, (k, cur) -> {
                    for (int i = 0; i < 3; i++) cur[i] -= v[i];
                    return cur[0] == 0 && cur[1] == 0 && cur[2] == 0 && Bukkit.getPlayerExact(k) == null ? null : cur;
                }));
                if (res.body() != null && res.body().has("deliver")) deliver(res.body().getAsJsonArray("deliver"));
                if (res.body() != null && res.body().has("mute")) {
                    java.util.Map<String, String> next = new java.util.HashMap<>();
                    for (var el : res.body().getAsJsonArray("mute")) {
                        JsonObject m = el.getAsJsonObject();
                        next.put(m.get("name").getAsString().toLowerCase(Locale.ROOT), m.get("message").getAsString());
                    }
                    muted.keySet().retainAll(next.keySet());
                    muted.putAll(next);
                }
                if (res.body() != null && res.body().has("warn")) {
                    for (var el : res.body().getAsJsonArray("warn")) {
                        JsonObject w = el.getAsJsonObject();
                        String who = w.get("name").getAsString(), why = w.get("reason").getAsString();
                        if (!warned.add(who.toLowerCase(Locale.ROOT))) continue;
                        Bukkit.getScheduler().runTask(this, () -> {
                            Component msg = Component.text("[Playmn] ", NamedTextColor.BLUE).append(Component.text("Heads-up: " + who + " is " + why + ".", NamedTextColor.YELLOW));
                            for (Player staff : Bukkit.getOnlinePlayers()) if (staff.hasPermission("playmn.staff")) staff.sendMessage(msg);
                            getLogger().info("Heads-up: " + who + " is " + why + ".");
                        });
                    }
                }
                if (res.body() != null && res.body().has("server") && !res.body().get("server").getAsString().equals(getConfig().getString("server-name"))) {
                    String n = res.body().get("server").getAsString();
                    Bukkit.getScheduler().runTask(this, () -> { getConfig().set("server-name", n); saveConfig(); });
                }
                if (res.body() != null && res.body().has("kick")) {
                    for (var el : res.body().getAsJsonArray("kick")) {
                        JsonObject k = el.getAsJsonObject();
                        if (!enforceBans() && !(k.has("local") && k.get("local").getAsBoolean())) continue;
                        String name = k.get("name").getAsString(), msg = k.get("message").getAsString();
                        checked.put(name.toLowerCase(Locale.ROOT), Map.entry(msg, System.currentTimeMillis()));
                        Bukkit.getScheduler().runTask(this, () -> {
                            Player p = Bukkit.getPlayerExact(name);
                            if (p != null) p.kick(Component.text(msg, NamedTextColor.RED));
                        });
                    }
                }
            } else {
                if (!res.error().equals(lastError)) getLogger().warning("Playmn: " + res.error());
                lastError = res.error();
            }
        } catch (Exception e) {
            String msg = "Couldn't reach Playmn (" + e.getClass().getSimpleName() + ").";
            if (!msg.equals(lastError)) getLogger().log(Level.WARNING, msg);
            lastError = msg;
        }
    }

    /** Runs store purchases for players who are online (main thread), then tells Playmn which ones ran. */
    private void deliver(com.google.gson.JsonArray orders) {
        if (orders.isEmpty()) {
            delivered.clear();
            return;
        }
        Bukkit.getScheduler().runTask(this, () -> {
            com.google.gson.JsonArray done = new com.google.gson.JsonArray();
            for (var el : orders) {
                JsonObject o = el.getAsJsonObject();
                String id = o.get("id").getAsString(), player = o.get("player").getAsString();
                if (delivered.contains(id)) { done.add(id); continue; }
                Player p = Bukkit.getPlayerExact(player);
                if (p == null || !player.matches("\\w{1,16}")) continue;
                for (var c : o.getAsJsonArray("commands")) {
                    String cmd = c.getAsString().replace("{player}", p.getName()).replace("{uuid}", p.getUniqueId().toString());
                    try {
                        Bukkit.dispatchCommand(Bukkit.getConsoleSender(), cmd);
                    } catch (Exception e) {
                        getLogger().warning("Store command failed (" + cmd + "): " + e.getMessage());
                    }
                }
                delivered.add(id);
                done.add(id);
                getLogger().info("Delivered store order " + id + " to " + p.getName() + ".");
                p.sendMessage(Component.text("[Playmn] ", NamedTextColor.BLUE).append(Component.text("Your purchase was delivered. Thanks for supporting the server!", NamedTextColor.GREEN)));
            }
            if (done.isEmpty()) return;
            JsonObject body = new JsonObject();
            body.add("ids", done);
            Bukkit.getScheduler().runTaskAsynchronously(this, () -> {
                try {
                    if (api.post("/plugin/delivered", body, apiKey()).ok()) done.forEach(x -> delivered.remove(x.getAsString()));
                } catch (Exception ignored) {
                    // stays in `delivered`; acked again on the next heartbeat without running twice
                }
            });
        });
    }

    // ---------- Ranked ----------
    /** /playmn match <winner> <loser> <mode> [score] — for duels plugins to run from console when a match ends. */
    private void match(CommandSender sender, String[] args) {
        if (args.length < 4) {
            say(sender, "Usage: /playmn match <winner> <loser> <mode> [score]   modes: Sword, Axe, Crystal, UHC, Pot, SMP, Mace", NamedTextColor.YELLOW);
            return;
        }
        if (apiKey().isBlank()) { say(sender, "Not linked to Playmn yet.", NamedTextColor.RED); return; }
        JsonObject body = new JsonObject();
        body.addProperty("winner", args[1]);
        body.addProperty("loser", args[2]);
        body.addProperty("mode", args[3]);
        if (args.length > 4) body.addProperty("score", args[4]);
        Bukkit.getScheduler().runTaskAsynchronously(this, () -> {
            try {
                PlaymnApi.Result res = api.post("/plugin/match", body, apiKey());
                Bukkit.getScheduler().runTask(this, () -> {
                    if (!res.ok() || res.body() == null) { say(sender, res.error(), NamedTextColor.RED); return; }
                    if (!res.body().get("rated").getAsBoolean()) {
                        say(sender, "Match saved for review (" + res.body().get("reason").getAsString() + ").", NamedTextColor.YELLOW);
                        return;
                    }
                    JsonObject w = res.body().getAsJsonObject("winner"), l = res.body().getAsJsonObject("loser");
                    tell(args[1], "+" + w.get("delta").getAsInt() + " rating · " + w.get("rating").getAsInt() + " (" + w.get("tier").getAsString() + " " + args[3] + ")", NamedTextColor.GREEN);
                    tell(args[2], l.get("delta").getAsInt() + " rating · " + l.get("rating").getAsInt() + " (" + l.get("tier").getAsString() + " " + args[3] + ")", NamedTextColor.RED);
                    say(sender, "Ranked: " + args[1] + " beat " + args[2] + " in " + args[3] + ".", NamedTextColor.GREEN);
                });
            } catch (Exception e) {
                Bukkit.getScheduler().runTask(this, () -> say(sender, "Couldn't reach Playmn; match not recorded.", NamedTextColor.RED));
            }
        });
    }

    /** /playmn award <player> <achievement name or id> — custom achievements for staff and other plugins. */
    private void award(CommandSender sender, String[] args) {
        if (args.length < 3) { say(sender, "Usage: /playmn award <player> <achievement name>", NamedTextColor.YELLOW); return; }
        if (apiKey().isBlank()) { say(sender, "Not linked to Playmn yet.", NamedTextColor.RED); return; }
        JsonObject body = new JsonObject();
        body.addProperty("player", args[1]);
        body.addProperty("achievement", String.join(" ", java.util.Arrays.copyOfRange(args, 2, args.length)));
        Bukkit.getScheduler().runTaskAsynchronously(this, () -> {
            try {
                PlaymnApi.Result res = api.post("/plugin/award", body, apiKey());
                Bukkit.getScheduler().runTask(this, () -> {
                    if (!res.ok()) { say(sender, res.error(), NamedTextColor.RED); return; }
                    String name = res.body().get("achievement").getAsString();
                    if (!res.body().get("new").getAsBoolean()) { say(sender, args[1] + " already has " + name + ".", NamedTextColor.GRAY); return; }
                    say(sender, "Gave " + name + " to " + args[1] + ".", NamedTextColor.GREEN);
                    Player p = Bukkit.getPlayerExact(args[1]);
                    if (p != null) p.sendMessage(Component.text("[Playmn] ", NamedTextColor.BLUE).append(Component.text("Achievement unlocked: " + name + "! It's on your Playmn profile.", NamedTextColor.GOLD)));
                });
            } catch (Exception e) {
                Bukkit.getScheduler().runTask(this, () -> say(sender, "Couldn't reach Playmn.", NamedTextColor.RED));
            }
        });
    }

    private final java.util.Map<String, Long> lastPlayerReport = new java.util.concurrent.ConcurrentHashMap<>();

    /** /report <player> <reason> — goes to the server's Playmn admin panel; staff online see it right away. */
    private void report(CommandSender sender, String[] args) {
        if (!(sender instanceof Player p)) { say(sender, "Only players can use /report.", NamedTextColor.YELLOW); return; }
        if (args.length < 2) { say(sender, "Usage: /report <player> <reason>", NamedTextColor.YELLOW); return; }
        if (apiKey().isBlank()) { say(sender, "Reports aren't set up on this server.", NamedTextColor.YELLOW); return; }
        if (args[0].equalsIgnoreCase(p.getName())) { say(sender, "You can't report yourself.", NamedTextColor.YELLOW); return; }
        Long last = lastPlayerReport.get(p.getName());
        if (last != null && System.currentTimeMillis() - last < 60_000) { say(sender, "Wait a minute before reporting again.", NamedTextColor.YELLOW); return; }
        lastPlayerReport.put(p.getName(), System.currentTimeMillis());
        String reason = String.join(" ", java.util.Arrays.copyOfRange(args, 1, args.length));
        JsonObject body = new JsonObject();
        body.addProperty("reporter", p.getName());
        body.addProperty("player", args[0]);
        body.addProperty("reason", reason);
        Bukkit.getScheduler().runTaskAsynchronously(this, () -> {
            try {
                PlaymnApi.Result res = api.post("/plugin/report", body, apiKey());
                Bukkit.getScheduler().runTask(this, () -> {
                    if (!res.ok()) { say(sender, res.error(), NamedTextColor.RED); return; }
                    say(sender, "Thanks. Staff will look at your report on " + args[0] + ".", NamedTextColor.GREEN);
                    Component line = Component.text("[Report] ", NamedTextColor.RED).append(Component.text(p.getName() + " → " + args[0] + ": " + reason, NamedTextColor.GRAY));
                    for (Player s : Bukkit.getOnlinePlayers()) if (s.hasPermission("playmn.staff") && s != p) s.sendMessage(line);
                });
            } catch (Exception e) {
                Bukkit.getScheduler().runTask(this, () -> say(sender, "Couldn't reach Playmn. Try again soon.", NamedTextColor.RED));
            }
        });
    }

    private void tell(String player, String text, NamedTextColor color) {
        Player p = Bukkit.getPlayerExact(player);
        if (p != null && !text.isEmpty()) p.sendMessage(Component.text("[Playmn Ranked] ", NamedTextColor.BLUE).append(Component.text(text, color)));
    }

    // ---------- Chat bridge ----------
    private String serverName() { return getConfig().getString("server-name", "here"); }

    private Component globalLine(String server, String name, String text) {
        return Component.text("[G] ", NamedTextColor.AQUA).append(Component.text("[" + server + "] ", NamedTextColor.DARK_GRAY))
                .append(Component.text(name, NamedTextColor.WHITE)).append(Component.text(": " + text, NamedTextColor.GRAY));
    }

    private void queueChat(Player p, String text, boolean global) {
        if (chatOut.size() > 200) return;
        JsonObject m = new JsonObject();
        m.addProperty("name", p.getName());
        m.addProperty("text", text);
        m.addProperty("global", global);
        m.addProperty("staff", p.hasPermission("playmn.staff"));
        chatOut.add(m);
    }

    /** Players muted by this server's staff in Playmn (name → message), refreshed every heartbeat. */
    private final java.util.Map<String, String> muted = new ConcurrentHashMap<>();

    @EventHandler(priority = EventPriority.LOWEST, ignoreCancelled = true)
    public void onMutedChat(AsyncChatEvent event) {
        String msg = muted.get(event.getPlayer().getName().toLowerCase(Locale.ROOT));
        if (msg == null) return;
        event.setCancelled(true);
        say(event.getPlayer(), msg, NamedTextColor.RED);
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onChat(AsyncChatEvent event) {
        if (apiKey().isBlank() || !getConfig().getBoolean("chat-bridge", true)) return;
        queueChat(event.getPlayer(), PlainTextComponentSerializer.plainText().serialize(event.message()), false);
    }

    private void syncChat() {
        String key = apiKey();
        if (key.isBlank() || !getConfig().getBoolean("chat-bridge", true)) return;
        com.google.gson.JsonArray out = new com.google.gson.JsonArray();
        JsonObject m;
        while (out.size() < 50 && (m = chatOut.poll()) != null) out.add(m);
        JsonObject body = new JsonObject();
        body.addProperty("since", chatSince);
        body.add("messages", out);
        try {
            PlaymnApi.Result res = api.post("/plugin/chat", body, key);
            if (!res.ok() || res.body() == null) return;
            chatSince = res.body().get("since").getAsLong();
            if (res.body().has("settings")) chatGlobal = res.body().getAsJsonObject("settings").get("global").getAsBoolean();
            var msgs = res.body().getAsJsonArray("messages");
            if (msgs.isEmpty()) return;
            Bukkit.getScheduler().runTask(this, () -> {
                for (var el : msgs) {
                    JsonObject c = el.getAsJsonObject();
                    String name = c.get("name").getAsString(), text = c.get("text").getAsString();
                    if ("global".equals(c.get("channel").getAsString())) {
                        Bukkit.broadcast(globalLine(c.has("server") ? c.get("server").getAsString() : "?", name, text));
                    } else {
                        Bukkit.broadcast(Component.text("[Web] ", NamedTextColor.BLUE).append(Component.text(name, NamedTextColor.WHITE)).append(Component.text(": " + text, NamedTextColor.GRAY)));
                    }
                }
            });
        } catch (Exception e) {
            // Playmn unreachable: put the messages back and try again in 2 seconds.
            for (var el : out) if (chatOut.size() < 200) chatOut.add(el.getAsJsonObject());
        }
    }

    private void bump(String name, int index, long by) {
        pending.compute(name, (k, v) -> {
            if (v == null) v = new long[3];
            v[index] += by;
            return v;
        });
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onBreak(BlockBreakEvent event) {
        bump(event.getPlayer().getName(), 1, 1);
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onKill(EntityDeathEvent event) {
        Player killer = event.getEntity().getKiller();
        if (killer != null && !(event.getEntity() instanceof Player)) bump(killer.getName(), 2, 1);
    }

    private boolean enforceBans() {
        return getConfig().getBoolean("enforce-network-bans", true);
    }

    /** Runs off the main thread, so a short HTTP call here doesn't lag the server. */
    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void onPreLogin(AsyncPlayerPreLoginEvent event) {
        String key = apiKey();
        if (key.isBlank()) return; // this server's own bans are always checked; network bans only when enforced
        String name = event.getName();
        String id = name.toLowerCase(Locale.ROOT);
        var hit = checked.get(id);
        String kick = null;
        if (hit != null && System.currentTimeMillis() - hit.getValue() < 60_000) {
            kick = hit.getKey();
        } else {
            JsonObject body = new JsonObject();
            body.addProperty("name", name);
            try {
                PlaymnApi.Result res = api.post("/plugin/check", body, key);
                if (!res.ok() || res.body() == null) return; // Playmn trouble: let them in
                boolean banned = res.body().get("banned").getAsBoolean();
                boolean local = res.body().has("local") && res.body().get("local").getAsBoolean();
                kick = banned && (local || enforceBans()) ? res.body().get("message").getAsString() : "";
                checked.put(id, Map.entry(kick, System.currentTimeMillis()));
            } catch (Exception e) {
                return; // can't reach Playmn: let them in
            }
        }
        if (kick != null && !kick.isEmpty()) {
            event.disallow(AsyncPlayerPreLoginEvent.Result.KICK_BANNED, Component.text(kick, NamedTextColor.RED));
        }
    }

    private String serverVersion() {
        return Bukkit.getName() + " " + Bukkit.getMinecraftVersion();
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (command.getName().equalsIgnoreCase("g")) {
            if (!(sender instanceof Player p)) { say(sender, "Only players can use /g.", NamedTextColor.YELLOW); return true; }
            if (apiKey().isBlank() || !getConfig().getBoolean("chat-bridge", true) || !chatGlobal) { say(sender, "Global chat is off on this server.", NamedTextColor.YELLOW); return true; }
            if (args.length == 0) { say(sender, "Usage: /g <message>", NamedTextColor.YELLOW); return true; }
            String mutedMsg = muted.get(p.getName().toLowerCase(Locale.ROOT));
            if (mutedMsg != null) { say(sender, mutedMsg, NamedTextColor.RED); return true; }
            Long last = lastGlobal.get(p.getName());
            if (last != null && System.currentTimeMillis() - last < 3000) { say(sender, "Slow down a little.", NamedTextColor.YELLOW); return true; }
            lastGlobal.put(p.getName(), System.currentTimeMillis());
            String text = String.join(" ", args);
            queueChat(p, text, true);
            // Other servers get it from Playmn; show it here right away.
            Bukkit.broadcast(globalLine(serverName(), p.getName(), text));
            return true;
        }
        if (command.getName().equalsIgnoreCase("report")) { report(sender, args); return true; }
        String sub = args.length == 0 ? "status" : args[0].toLowerCase(Locale.ROOT);
        switch (sub) {
            case "link" -> {
                if (args.length < 2) {
                    say(sender, "Usage: /playmn link <code>  (get a code at playmn.app → Servers → Connect)", NamedTextColor.YELLOW);
                    return true;
                }
                link(sender, args[1].trim().toUpperCase(Locale.ROOT));
            }
            case "status" -> status(sender);
            case "match" -> match(sender, args);
            case "award" -> award(sender, args);
            case "unlink" -> {
                getConfig().set("api-key", "");
                saveConfig();
                say(sender, "Unlinked. This server no longer reports to Playmn.", NamedTextColor.YELLOW);
            }
            default -> say(sender, "Usage: /playmn <link|status|unlink|match|award>", NamedTextColor.YELLOW);
        }
        return true;
    }

    private void link(CommandSender sender, String code) {
        say(sender, "Linking with Playmn…", NamedTextColor.GRAY);
        JsonObject body = new JsonObject();
        body.addProperty("code", code);
        body.addProperty("platform", Bukkit.getName());
        body.addProperty("version", serverVersion());
        String address = getConfig().getString("address", "");
        if (!address.isBlank()) body.addProperty("address", address);

        Bukkit.getScheduler().runTaskAsynchronously(this, () -> {
            try {
                PlaymnApi.Result res = api.post("/plugin/link", body, null);
                // Back on the main thread to touch the config and the sender.
                Bukkit.getScheduler().runTask(this, () -> {
                    if (!res.ok() || res.body() == null || !res.body().has("apiKey")) {
                        say(sender, res.error(), NamedTextColor.RED);
                        return;
                    }
                    getConfig().set("api-key", res.body().get("apiKey").getAsString());
                    saveConfig();
                    String name = res.body().getAsJsonObject("server").get("name").getAsString();
                    getConfig().set("server-name", name);
                    say(sender, "✔ Connected as " + name + ". Players online now show on Playmn.", NamedTextColor.GREEN);
                    getLogger().info("Linked to Playmn as " + name + ".");
                    Bukkit.getScheduler().runTaskAsynchronously(this, this::sendHeartbeat);
                });
            } catch (Exception e) {
                Bukkit.getScheduler().runTask(this, () ->
                        say(sender, "Couldn't reach Playmn at " + getConfig().getString("api-url") + ". Check the server's internet access.", NamedTextColor.RED));
            }
        });
    }

    private void status(CommandSender sender) {
        if (apiKey().isBlank()) {
            say(sender, "Not linked. Get a code at playmn.app (Servers → Connect), then /playmn link <code>.", NamedTextColor.YELLOW);
            return;
        }
        Instant last = lastReport;
        if (lastError != null) say(sender, "Linked, but the last report failed: " + lastError, NamedTextColor.RED);
        else if (last == null) say(sender, "Linked. First report is on its way.", NamedTextColor.GRAY);
        else say(sender, "Linked. Last report " + (Instant.now().getEpochSecond() - last.getEpochSecond()) + "s ago.", NamedTextColor.GREEN);
    }

    private void say(CommandSender sender, String text, NamedTextColor color) {
        sender.sendMessage(Component.text("[Playmn] ", NamedTextColor.BLUE).append(Component.text(text, color)));
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (command.getName().equalsIgnoreCase("report")) {
            return args.length == 1 ? Bukkit.getOnlinePlayers().stream().map(Player::getName).filter(n -> n.toLowerCase(Locale.ROOT).startsWith(args[0].toLowerCase(Locale.ROOT)) && !n.equals(sender.getName())).toList() : List.of();
        }
        return args.length == 1 ? List.of("link", "status", "unlink", "match", "award").stream().filter(s -> s.startsWith(args[0].toLowerCase(Locale.ROOT))).toList() : List.of();
    }
}
