package nz.bbqrecipes.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/** Lets the page start, stop and look at the thermometer tracking. */
@CapacitorPlugin(name = "Thermo")
public class ThermoPlugin extends Plugin {

    /** Starts tracking, or passes on changed settings while it is running. */
    @PluginMethod
    public void start(PluginCall call) {
        try {
            ContextCompat.startForegroundService(getContext(), new Intent(getContext(), ThermoService.class).setAction(ThermoService.START).putExtra("config", call.getString("config")));
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("Could not start", e);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (ThermoService.running) getContext().startService(new Intent(getContext(), ThermoService.class).setAction(ThermoService.STOP));
        call.resolve();
    }

    @PluginMethod
    public void state(PluginCall call) {
        try {
            JSObject out;
            synchronized (ThermoService.core) {
                out = JSObject.fromJSONObject(ThermoService.core.state(call.getData().optLong("since")));
            }
            PowerManager p = getContext().getSystemService(PowerManager.class);
            call.resolve(out.put("running", ThermoService.running).put("stopped", ThermoService.prefs(getContext()).getLong("stopped", 0)).put("free", p.isIgnoringBatteryOptimizations(getContext().getPackageName())));
        } catch (JSONException e) {
            call.reject("Not readable", e);
        }
    }

    /** Rings in ten seconds, so there is time to lock the phone. */
    @PluginMethod
    public void test(PluginCall call) {
        ThermoService.channels(getContext());
        Context c = getContext().getApplicationContext();
        new Handler(Looper.getMainLooper()).postDelayed(() -> ThermoService.ring(c, new ThermoCore.Alarm("test", "Test alarm", "This is what it sounds like when your meat is ready.")), 10000);
        call.resolve();
    }

    /** Asks Android not to put the tracking to sleep on a long cook. */
    @SuppressLint("BatteryLife")
    @PluginMethod
    public void battery(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName())));
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("Not available", e);
        }
    }

    // A touch on one of the notifications opens the thermometer page.
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if ("thermo".equals(intent.getStringExtra("open"))) notifyListeners("open", new JSObject(), true);
    }

    @Override
    public void load() {
        Intent i = getActivity().getIntent();
        if (i != null && "thermo".equals(i.getStringExtra("open"))) notifyListeners("open", new JSObject(), true);
    }
}
