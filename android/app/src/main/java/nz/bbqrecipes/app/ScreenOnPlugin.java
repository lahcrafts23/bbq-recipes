package nz.bbqrecipes.app;

import android.content.pm.PackageManager;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Keeps the phone's screen lit while a recipe is open, and says which build is installed. */
@CapacitorPlugin(name = "ScreenOn")
public class ScreenOnPlugin extends Plugin {

    @PluginMethod
    public void build(PluginCall call) {
        try {
            long code = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).getLongVersionCode();
            call.resolve(new JSObject().put("build", code));
        } catch (PackageManager.NameNotFoundException e) {
            call.reject("Not found", e);
        }
    }

    @PluginMethod
    public void set(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
