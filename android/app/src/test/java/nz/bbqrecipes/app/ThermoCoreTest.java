package nz.bbqrecipes.app;

import static org.junit.Assert.*;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

public class ThermoCoreTest {

    long now = 1_800_000_000_000L, quiet = 0;
    double[] temps = { 24.4, Double.NaN, 40, 90 };
    String mode = "ok";
    int calls = 0, tokens = 0;
    ThermoCore core = new ThermoCore();

    String raw() {
        ByteBuffer b = ByteBuffer.allocate(16).order(ByteOrder.LITTLE_ENDIAN);
        for (double t : temps) b.putInt(Double.isNaN(t) ? -10 : (int) Math.round((t * 1.8 + 32) * 100));
        return Base64.getEncoder().encodeToString(b.array());
    }

    String serve(String url, Map<String, String> h) throws Exception {
        calls++;
        if (mode.equals("down")) throw new java.io.IOException("offline");
        String path = url.replace("https://openapi.tuyaus.com", ""), tok = h.getOrDefault("access_token", "");
        assertEquals(ThermoCore.sign("id", "secret", tok, h.get("t"), path), h.get("sign"));
        if (path.startsWith("/v1.0/token")) return "{\"success\":true,\"result\":{\"access_token\":\"t" + ++tokens + "\",\"expire_time\":7200}}";
        if (mode.equals("renew") && tok.equals("t1")) return "{\"success\":false,\"code\":1010,\"msg\":\"token invalid\"}";
        if (mode.equals("expired")) return "{\"success\":false,\"code\":28841002,\"msg\":\"expired\"}";
        return "{\"success\":true,\"result\":{\"properties\":[{\"dp_id\":107,\"value\":\"" + raw() + "\",\"time\":" + (now - quiet) + "},{\"dp_id\":101,\"value\":80},{\"dp_id\":111,\"value\":2}]}}";
    }

    JSONObject config(int rev, int target) throws Exception {
        JSONObject meat = new JSONObject().put("name", "Brisket").put("kind", "meat").put("target", target).put("rev", rev), bbq = new JSONObject().put("name", "BBQ").put("kind", "bbq").put("low", 105).put("high", 135), off = new JSONObject().put("name", "Spare").put("kind", "off");
        return new JSONObject().put("id", "id").put("secret", "secret").put("host", "openapi.tuyaus.com").put("device", "dev").put("on", 1_800_000_000_000L).put("probes", new JSONArray(Arrays.asList(meat, off, off, bbq)));
    }

    List<String> go(int n) {
        List<String> out = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            now += 30000;
            for (ThermoCore.Alarm a : core.step(this::serve, now)) out.add(a.title);
        }
        return out;
    }

    // The same answer as Node's own crypto gives, which the page's tests check against.
    @Test
    public void signsLikeThePage() throws Exception {
        assertEquals("5697654394CBBD000577E4DB073EEE7777D28798D4CAF5F132135FCEC2834656", ThermoCore.sign("testid", "testsecret", "tok1", "1800000000000", "/v2.0/cloud/thing/dev1/shadow/properties"));
    }

    @Test
    public void readsARealReading() {
        Double[] t = ThermoCore.decode("a61d0000f6fffffff6fffffff6ffffff", false); // from the thermometer itself: 75.9 F
        assertEquals(24.4, t[0], .01);
        assertNull(t[1]);
        assertEquals(204.4, ThermoCore.decode(Base64.getEncoder().encodeToString(new byte[] { 0x40, (byte) 0x9c, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 }), false)[0], .1); // 400 F
        assertNull(ThermoCore.decode("??", false));
    }

    @Test
    public void rings() throws Exception {
        core.configure(config(0, 95));
        assertEquals(List.of(), go(4)); // still warming up
        assertEquals("Brisket 24 \u00b0C, BBQ 90 \u00b0C", core.line());
        temps[3] = 120;
        assertEquals(List.of(), go(4));
        temps[3] = 90;
        assertEquals(List.of("The BBQ is too cold"), go(29));
        assertEquals(List.of("The BBQ is too cold"), go(4)); // again after 15 minutes
        temps[3] = 120;
        temps[0] = 95;
        assertEquals(List.of("Brisket is ready"), go(40)); // only once
        ThermoCore again = new ThermoCore();
        again.load(core.save()); // the phone restarted the app
        core = again;
        assertEquals(List.of(), go(3));
        core.configure(config(1, 90)); // a new target rings again
        assertEquals(List.of("Brisket is ready"), go(3));
        assertEquals(3, core.state(now - 90000).getJSONArray("hist").length());
        assertEquals(80, core.battery);
    }

    @Test
    public void staysQuietWhenTurnedOff() throws Exception {
        core.configure(config(0, 30).put("quiet", true));
        temps[0] = 95;
        assertEquals(List.of(), go(3));
        mode = "down";
        assertEquals(List.of(), go(20));
        mode = "ok";
        core.configure(config(0, 30));
        assertEquals(1, go(2).size());
    }

    @Test
    public void saysWhenItIsLost() throws Exception {
        core.configure(config(0, 95));
        go(2);
        mode = "renew";
        assertEquals(List.of(), go(2));
        assertEquals(0, core.failed);
        mode = "down";
        assertEquals(List.of("No temperatures"), go(20));
        mode = "expired";
        go(1);
        assertEquals(28841002, core.code);
        mode = "ok";
        assertEquals(List.of(), go(2));
        quiet = 11 * 60000; // Tuya answers, but the thermometer has gone
        int kept = core.hist.length();
        assertEquals(List.of("No temperatures"), go(5));
        assertEquals(kept, core.hist.length());
        for (int i = 0; i < 1500; i++) {
            quiet = 0;
            go(1);
        }
        assertTrue(core.hist.length() <= 1441);
    }
}
