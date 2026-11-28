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
    private PlaymnApi api;
    private BukkitTask heartbeat;
    private volatile Instant lastReport;
    private volatile String lastError;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        api = new PlaymnApi(getConfig().getString("api-url", "https://playmn.playmn.workers.dev"), getPluginMeta().getVersion());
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
    }

    @Override
    public void onDisable() {
        if (heartbeat != null) heartbeat.cancel();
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
                if (enforceBans() && res.body() != null && res.body().has("kick")) {
                    for (var el : res.body().getAsJsonArray("kick")) {
                        JsonObject k = el.getAsJsonObject();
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
        if (key.isBlank() || !enforceBans()) return;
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
                kick = res.body().get("banned").getAsBoolean() ? res.body().get("message").getAsString() : "";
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
            case "unlink" -> {
                getConfig().set("api-key", "");
                saveConfig();
                say(sender, "Unlinked. This server no longer reports to Playmn.", NamedTextColor.YELLOW);
            }
            default -> say(sender, "Usage: /playmn <link|status|unlink>", NamedTextColor.YELLOW);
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
        return args.length == 1 ? List.of("link", "status", "unlink").stream().filter(s -> s.startsWith(args[0].toLowerCase(Locale.ROOT))).toList() : List.of();
    }
}
