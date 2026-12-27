package nz.bbqrecipes.app;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Downloads the newest build and hands it to Android's own install screen.
 * Android only accepts it over this app if it is signed with the same key.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    private static final String APK = "https://github.com/lahcrafts23/bbq-recipes/releases/download/android-latest/Whats-Cooking.apk";
    private volatile boolean busy = false;

    /** Gets the file, unless a good copy is already here. Sends "progress" events with a percent. */
    @PluginMethod
    public void download(PluginCall call) {
        if (busy) {
            call.reject("Already downloading", "BUSY");
            return;
        }
        busy = true;
        int wanted = call.getInt("build", 0);
        new Thread(() -> {
            try {
                if (buildOf(file()) < wanted || !file().exists()) fetch();
                long got = buildOf(file());
                if (got <= installed()) {
                    file().delete();
                    call.reject("Not a newer version of this app", "BAD_FILE");
                } else {
                    call.resolve(new JSObject().put("build", got));
                }
            } catch (Exception e) {
                call.reject("Download failed", "DOWNLOAD", e);
            } finally {
                busy = false;
            }
        }).start();
    }

    /** Opens the install screen, or first the setting that lets this app install updates. */
    @PluginMethod
    public void install(PluginCall call) {
        try {
            if (!getContext().getPackageManager().canRequestPackageInstalls()) {
                Uri self = Uri.parse("package:" + getContext().getPackageName());
                getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, self));
                call.resolve(new JSObject().put("needsPermission", true));
                return;
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file());
            Intent open = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(open);
            call.resolve(new JSObject().put("needsPermission", false));
        } catch (Exception e) {
            call.reject("Could not open the install screen", "INSTALL", e);
        }
    }

    private File file() {
        return new File(getContext().getCacheDir(), "update.apk");
    }

    private long installed() throws PackageManager.NameNotFoundException {
        return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).getLongVersionCode();
    }

    /** The build number inside a downloaded file, or 0 if it is missing, broken or some other app. */
    private long buildOf(File f) {
        if (!f.exists()) return 0;
        PackageInfo info = getContext().getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
        return info != null && getContext().getPackageName().equals(info.packageName) ? info.getLongVersionCode() : 0;
    }

    private void fetch() throws IOException {
        File part = new File(getContext().getCacheDir(), "update.part");
        HttpURLConnection c = (HttpURLConnection) new URL(APK).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            long size = c.getContentLengthLong(), done = 0;
            int shown = -1;
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(part)) {
                byte[] buf = new byte[32768];
                for (int n; (n = in.read(buf)) > 0; ) {
                    out.write(buf, 0, n);
                    done += n;
                    int percent = size > 0 ? (int) (done * 100 / size) : 0;
                    if (percent != shown) {
                        shown = percent;
                        notifyListeners("progress", new JSObject().put("percent", percent));
                    }
                }
            }
            if (size > 0 && done != size) throw new IOException("Cut off");
            file().delete();
            if (!part.renameTo(file())) throw new IOException("Could not save");
        } finally {
            part.delete();
            c.disconnect();
        }
    }
}
