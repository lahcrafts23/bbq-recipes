package nz.bbqrecipes.app;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Reads the thermometer and decides when to ring, with nothing from Android in it so that it can be tested on its own.
 * The rules are the same as in thermo.js, which does this job on the page.
 */
class ThermoCore {

    interface Http {
        String get(String url, Map<String, String> headers) throws Exception;
    }

    static class Alarm {
        final String key, title, body;

        Alarm(String key, String title, String body) {
            this.key = key;
            this.title = title;
            this.body = body;
        }
    }

    static class Refused extends Exception {
        final int code;

        Refused(int code, String message) {
            super(message);
            this.code = code;
        }
    }

    static final long MIN = 60000, OLD = 10 * MIN, KEEP = 12 * 60 * MIN, LONGEST = 24 * 60 * MIN;

    JSONObject config = new JSONObject();
    JSONArray hist = new JSONArray();
    Double[] temps;
    int battery = -1, failed = 0, code = 0;
    long at = 0, sent = 0, token = 0;
    String access = "", message = "";
    boolean told = false;
    final Map<String, long[]> probes = new TreeMap<>(); // name of the setting: {revision, last rang, been up to heat}

    long started() {
        return config.optLong("on");
    }

    static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format(Locale.ROOT, "%02x", x));
        return s.toString();
    }

    static String sign(String id, String secret, String token, String t, String path) throws Exception {
        String empty = hex(MessageDigest.getInstance("SHA-256").digest());
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return hex(mac.doFinal((id + token + t + "GET\n" + empty + "\n\n" + path).getBytes(StandardCharsets.UTF_8))).toUpperCase(Locale.ROOT);
    }

    private Object get(Http http, long now, String path, String token) throws Exception {
        String id = config.getString("id"), t = String.valueOf(now);
        Map<String, String> h = new LinkedHashMap<>();
        h.put("client_id", id);
        h.put("sign", sign(id, config.getString("secret"), token, t, path));
        h.put("t", t);
        h.put("sign_method", "HMAC-SHA256");
        if (!token.isEmpty()) h.put("access_token", token);
        JSONObject d = new JSONObject(http.get("https://" + config.getString("host") + path, h));
        if (!d.optBoolean("success")) throw new Refused(d.optInt("code"), d.optString("msg", "refused"));
        return d.get("result");
    }

    private void signIn(Http http, long now) throws Exception {
        JSONObject r = (JSONObject) get(http, now, "/v1.0/token?grant_type=1", "");
        access = r.getString("access_token");
        token = now + r.optLong("expire_time", 3600) * 1000 - MIN;
    }

    /** Four probes, four bytes each, low byte first, in hundredths of a degree Fahrenheit. An empty socket reads -0.1. */
    static Double[] decode(String v, boolean celsius) {
        byte[] b;
        try {
            if (v.matches("[0-9a-fA-F]{32,}")) {
                b = new byte[v.length() / 2];
                for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(v.substring(i * 2, i * 2 + 2), 16);
            } else b = Base64.getMimeDecoder().decode(v);
        } catch (IllegalArgumentException e) {
            return null;
        }
        if (b.length < 16) return null;
        Double[] out = new Double[4];
        for (int i = 0; i < 4; i++) {
            int lo = (b[i * 4] & 255) | (b[i * 4 + 1] & 255) << 8, hi = (b[i * 4 + 2] & 255) | (b[i * 4 + 3] & 255) << 8;
            int raw = hi == 65535 || lo > 65000 ? lo - 65536 : hi == 1 ? lo + 65536 : lo;
            if (raw == -10) continue;
            double t = celsius ? raw / 100.0 : (raw / 100.0 - 32) / 1.8;
            if (t > -40 && t < 500) out[i] = Math.round(t * 10) / 10.0;
        }
        return out;
    }

    private void read(Http http, long now) throws Exception {
        String path = "/v2.0/cloud/thing/" + config.getString("device") + "/shadow/properties";
        if (access.isEmpty() || token < now) signIn(http, now);
        Object r;
        try {
            r = get(http, now, path, access);
        } catch (Refused e) {
            if (e.code != 1010 && e.code != 1011) throw e;
            signIn(http, now);
            r = get(http, now, path, access);
        }
        JSONArray l = ((JSONObject) r).optJSONArray("properties");
        Double[] got = null;
        int off = 0;
        long newest = 0;
        for (int i = 0; l != null && i < l.length(); i++) {
            JSONObject p = l.getJSONObject(i);
            newest = Math.max(newest, p.optLong("time"));
            if (p.optInt("dp_id") == 107) got = decode(p.optString("value"), config.optBoolean("celsius"));
            if (p.optInt("dp_id") == 111) off = p.optInt("value");
            if (p.optInt("dp_id") == 101) battery = p.optInt("value", -1);
        }
        if (got == null) throw new Refused(0, "the thermometer has not sent any temperatures yet. Turn it on and check it in Smart Life");
        if (off > 0 && off < 16) for (int i = 0; i < 4; i++) if ((off >> i & 1) == 1) got[i] = null;
        temps = got;
        at = now;
        sent = newest;
    }

    /** One look at the thermometer. Gives back anything the person should be woken for. */
    List<Alarm> step(Http http, long now) {
        List<Alarm> out = new ArrayList<>();
        try {
            read(http, now);
            failed = 0;
            code = 0;
            message = "";
        } catch (Exception e) {
            failed++;
            code = e instanceof Refused ? ((Refused) e).code : -1;
            message = e instanceof Refused ? String.valueOf(e.getMessage()) : "";
        }
        boolean old = at > 0 && failed == 0 && now - sent > OLD;
        boolean hush = config.optBoolean("quiet"); // turned off in Settings. Nothing counts as rung, so it rings if it is turned back on
        if (failed >= 6 || old) {
            if (!told && !hush) out.add(new Alarm("lost", "No temperatures", old ? "Nothing new from the thermometer for 10 minutes. Check it is on and has WiFi." : "The app has not been able to read the thermometer for a few minutes. Check your internet."));
            told = !hush;
        }
        if (failed > 0 || old) return out;
        told = false;
        try {
            JSONArray row = new JSONArray().put(now);
            for (Double t : temps) row.put(t == null ? JSONObject.NULL : t);
            hist.put(row);
            while (hist.length() > 0 && hist.getJSONArray(0).getLong(0) < now - KEEP) hist.remove(0);
            JSONArray l = config.optJSONArray("probes");
            for (int i = 0; !hush && l != null && i < 4 && i < l.length(); i++) if (temps[i] != null) check(out, l.getJSONObject(i), i, temps[i], now);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        return out;
    }

    // Meat rings once when it gets there. The BBQ only rings after it has been up to heat, then every 15 minutes while it is out.
    private void check(List<Alarm> out, JSONObject p, int i, double t, long now) {
        long[] s = probes.get("p" + i);
        if (s == null || s[0] != p.optLong("rev")) probes.put("p" + i, s = new long[] { p.optLong("rev"), 0, 0 });
        String kind = p.optString("kind"), name = p.optString("name");
        double target = p.optDouble("target", 0), low = p.optDouble("low", 0), high = p.optDouble("high", 0);
        if (kind.equals("meat") && target > 0 && t >= target && s[1] == 0) {
            s[1] = now;
            out.add(new Alarm("p" + i, name + " is ready", "It has reached " + Math.round(t) + " \u00b0C."));
        } else if (kind.equals("bbq") && low > 0 && high > 0) {
            String is = t < low ? "cold" : t > high ? "hot" : "";
            if (is.isEmpty()) {
                s[1] = 0;
                s[2] = 1;
            } else if ((s[2] == 1 || is.equals("hot")) && now - s[1] > 15 * MIN) {
                s[1] = now;
                out.add(new Alarm("p" + i, "The BBQ is too " + is, "It is " + Math.round(t) + " \u00b0C. You want " + Math.round(low) + " to " + Math.round(high) + " \u00b0C."));
            }
        }
    }

    /** One line for the notification that shows while a cook is tracked. */
    String line() {
        if (temps == null) return "Reading the thermometer\u2026";
        StringBuilder s = new StringBuilder();
        JSONArray l = config.optJSONArray("probes");
        for (int i = 0; i < 4; i++) {
            JSONObject p = l == null ? null : l.optJSONObject(i);
            if (temps[i] == null || p != null && p.optString("kind").equals("off")) continue;
            if (s.length() > 0) s.append(", ");
            s.append(p == null ? "Probe " + (i + 1) : p.optString("name")).append(' ').append(Math.round(temps[i])).append(" \u00b0C");
        }
        return (failed > 0 ? "Trying to reconnect. Last: " : "") + (s.length() == 0 ? "No probes plugged in" : s);
    }

    /** What the page shows. Only the readings after "since", so it stays small. */
    JSONObject state(long since) throws JSONException {
        JSONArray later = new JSONArray(), t = new JSONArray();
        for (int i = 0; i < hist.length(); i++) if (hist.getJSONArray(i).getLong(0) > since) later.put(hist.getJSONArray(i));
        for (int i = 0; temps != null && i < 4; i++) t.put(temps[i] == null ? JSONObject.NULL : temps[i]);
        return new JSONObject().put("at", at).put("sent", sent).put("temps", temps == null ? JSONObject.NULL : t).put("battery", battery).put("failed", failed).put("code", code).put("message", message).put("on", started()).put("hist", later);
    }

    /** Kept on the phone, so a restart in the middle of a cook carries on. */
    String save() throws JSONException {
        JSONObject p = new JSONObject();
        for (Map.Entry<String, long[]> e : probes.entrySet()) p.put(e.getKey(), new JSONArray().put(e.getValue()[0]).put(e.getValue()[1]).put(e.getValue()[2]));
        return new JSONObject().put("config", config).put("hist", hist).put("probes", p).toString();
    }

    void load(String text) throws JSONException {
        JSONObject d = new JSONObject(text), p = d.getJSONObject("probes");
        config = d.getJSONObject("config");
        hist = d.getJSONArray("hist");
        for (int i = 0; i < 4; i++) {
            JSONArray l = p.optJSONArray("p" + i);
            if (l != null) probes.put("p" + i, new long[] { l.getLong(0), l.getLong(1), l.getLong(2) });
        }
    }

    /** New settings. A different start time means a new cook. */
    void configure(JSONObject next) {
        if (next.optLong("on") != started()) {
            hist = new JSONArray();
            probes.clear();
            failed = 0;
            told = false;
        }
        if (!next.optString("id").equals(config.optString("id")) || !next.optString("secret").equals(config.optString("secret"))) access = "";
        config = next;
    }
}
