package app.playmn.link;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/** Minimal client for the Playmn plugin API (see docs-plugin-api.md). Call from async threads only. */
final class PlaymnApi {
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final String baseUrl;
    private final String userAgent;

    PlaymnApi(String baseUrl, String pluginVersion) {
        this.baseUrl = baseUrl.replaceAll("/+$", "");
        this.userAgent = "PlaymnLink/" + pluginVersion;
    }

    record Result(int status, JsonObject body) {
        boolean ok() { return status >= 200 && status < 300; }
        String error() {
            return body != null && body.has("error") ? body.get("error").getAsString() : "Playmn answered with HTTP " + status + ".";
        }
    }

    Result post(String path, JsonObject payload, String apiKey) throws IOException, InterruptedException {
        HttpRequest.Builder req = HttpRequest.newBuilder(URI.create(baseUrl + "/api" + path))
                .timeout(Duration.ofSeconds(15))
                .header("content-type", "application/json")
                .header("user-agent", userAgent)
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString()));
        if (apiKey != null && !apiKey.isBlank()) req.header("authorization", "Bearer " + apiKey);
        HttpResponse<String> res = http.send(req.build(), HttpResponse.BodyHandlers.ofString());
        JsonObject body = null;
        try {
            body = JsonParser.parseString(res.body()).getAsJsonObject();
        } catch (RuntimeException ignored) {
            // not JSON; error() falls back to the status code
        }
        return new Result(res.statusCode(), body);
    }
}
