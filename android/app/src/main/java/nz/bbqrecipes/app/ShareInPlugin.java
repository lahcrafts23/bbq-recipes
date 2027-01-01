package nz.bbqrecipes.app;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.os.Environment;
import android.provider.MediaStore;
import androidx.core.content.IntentCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Takes what other apps share with this one, reads a web page someone shared, and keeps a weekly backup in Downloads. */
@CapacitorPlugin(name = "ShareIn")
public class ShareInPlugin extends Plugin {

    private static final long BIGGEST = 300L * 1024 * 1024;
    private static final long LONG = 5 * 60 * 1000;
    private static final int PAGE = 3 * 1024 * 1024, MOST = 20;
    private static final String FOLDER = Environment.DIRECTORY_DOWNLOADS + "/Whats Cooking/";
    /** Says what it is. The sites that make link previews for other apps answer this. */
    private static final String AGENT = "Mozilla/5.0 (compatible; WhatsCookingApp/1.0)";
    private JSObject waiting;

    @Override
    public void load() {
        Intent i = getActivity().getIntent();
        if (i != null && (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) receive(i);
    }

    @Override
    protected void handleOnNewIntent(Intent i) {
        super.handleOnNewIntent(i);
        receive(i);
    }

    private void receive(Intent i) {
        String action = i.getAction();
        if ("nz.bbqrecipes.app.GO".equals(action)) {      // a shortcut on the app's icon; the page checks the name
            getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
            synchronized (this) {
                waiting = new JSObject().put("page", i.getStringExtra("page"));
            }
            notifyListeners("shared", new JSObject(), true);
            return;
        }
        if (!Intent.ACTION_SEND.equals(action) && !Intent.ACTION_SEND_MULTIPLE.equals(action)) return;
        CharSequence words = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String text = words == null ? "" : words.toString(), title = i.getStringExtra(Intent.EXTRA_SUBJECT);
        List<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(action)) {
            Uri u = IntentCompat.getParcelableExtra(i, Intent.EXTRA_STREAM, Uri.class);
            if (u != null) uris.add(u);
        } else {
            List<Uri> l = IntentCompat.getParcelableArrayListExtra(i, Intent.EXTRA_STREAM, Uri.class);
            if (l != null) uris.addAll(l);
        }
        // So turning the phone, or coming back later, does not bring the same thing in again.
        getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
        new Thread(() -> {
            JSArray files = new JSArray();
            JSObject talk = null;
            int missed = 0;
            File dir = new File(getContext().getCacheDir(), "inbox");
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) f.delete();
            dir.mkdirs();
            for (Uri u : uris) {
                String end = null;
                File to = null;
                try {
                    if (files.length() >= MOST || !ShareInCore.allowed(u.getScheme(), u.getAuthority(), getContext().getPackageName())) throw new IOException("not taken");
                    String type = getContext().getContentResolver().getType(u);
                    end = ShareInCore.ending(type);
                    if (end == null) throw new IOException("not a picture or video");
                    long ms = type.startsWith("video/") ? LongSound.length(getContext(), u) : 0;
                    if (ms > LONG) {
                        if (talk != null) throw new IOException("one at a time");
                        talk = takeLong(u, ms);
                        continue;
                    }
                    to = new File(dir, System.currentTimeMillis() + "-" + files.length() + end);
                    copy(u, to);
                    files.put(new JSObject().put("path", to.getAbsolutePath()).put("type", type).put("name", "shared" + end));
                } catch (Exception e) {
                    if (to != null) to.delete();
                    missed++;
                }
            }
            synchronized (this) {
                waiting = new JSObject().put("text", text.length() > 60000 ? text.substring(0, 60000) : text).put("title", title == null ? "" : title).put("files", files).put("missed", missed);
                if (talk != null) waiting.put("talk", talk);
            }
            notifyListeners("shared", new JSObject(), true);
        }).start();
    }

    private File longDir() {
        return new File(getContext().getFilesDir(), "long");
    }

    private void empty(File dir) {
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
    }

    /** A long video stays where it is. Only its sound and a few pictures are kept here, until it has been written down. */
    private JSObject takeLong(Uri u, long ms) {
        File dir = longDir(), part = new File(dir, "new.m4a"), sound = new File(dir, "sound.m4a");
        JSObject talk = new JSObject().put("ms", ms);
        notifyListeners("long", new JSObject().put("percent", 0).put("ms", ms), true);
        try {
            dir.mkdirs();
            part.delete();
            LongSound.pull(getContext(), u, part, ms, p -> notifyListeners("long", new JSObject().put("percent", p).put("ms", ms)));
            for (File f : dir.listFiles()) if (!f.equals(part)) f.delete();
            if (!part.renameTo(sound)) throw new IOException("no room");
            LongSound.pictures(getContext(), u, dir, ms, 16);
            JSArray stills = new JSArray();
            File[] all = dir.listFiles((d, n) -> n.startsWith("still-"));
            if (all != null) {
                java.util.Arrays.sort(all);
                for (File f : all) stills.put(f.getAbsolutePath());
            }
            return talk.put("id", System.currentTimeMillis()).put("stills", stills);
        } catch (Exception e) {
            part.delete();
            return talk.put("error", e.getMessage() == null ? "" : e.getMessage());
        }
    }

    /** The next bit of a long video's sound, ready to be written down. */
    @PluginMethod
    public void piece(PluginCall call) {
        long from = (long) (double) call.getDouble("from", 0.0);
        new Thread(() -> {
            File sound = new File(longDir(), "sound.m4a");
            if (!sound.exists()) {
                call.reject("The sound is not here any more", "GONE");
                return;
            }
            try {
                LongSound.Piece p = LongSound.piece(sound, from);
                call.resolve(new JSObject().put("sound", Base64.encodeToString(p.wav, Base64.NO_WRAP)).put("loud", p.loud).put("next", p.next).put("last", p.last));
            } catch (Exception e) {
                call.reject("Could not read the sound", "SOUND", e);
            }
        }).start();
    }

    @PluginMethod
    public void forget(PluginCall call) {
        empty(longDir());
        call.resolve();
    }

    private void copy(Uri from, File to) throws IOException {
        try (InputStream in = getContext().getContentResolver().openInputStream(from); OutputStream out = new FileOutputStream(to)) {
            if (in == null) throw new IOException("empty");
            byte[] b = new byte[65536];
            long all = 0;
            for (int n; (n = in.read(b)) > 0; ) {
                if ((all += n) > BIGGEST) throw new IOException("too big");
                out.write(b, 0, n);
            }
        }
    }

    /** What was shared last, once. */
    @PluginMethod
    public synchronized void take(PluginCall call) {
        JSObject w = waiting;
        waiting = null;
        call.resolve(w == null ? new JSObject() : w);
    }

    /** The words of a public web page the person shared. No sign-in goes with it, so a private page stays private. */
    @PluginMethod
    public void page(PluginCall call) {
        String first = call.getString("url", "");
        new Thread(() -> {
            try {
                String url = first;
                for (int hop = 0; hop < 8; hop++) {
                    if (!ShareInCore.webPage(url)) throw new IOException("not a web page");
                    URL u = new URL(url);
                    for (InetAddress a : InetAddress.getAllByName(u.getHost())) if (!ShareInCore.outside(a)) throw new IOException("not outside");
                    HttpURLConnection c = (HttpURLConnection) u.openConnection();
                    try {
                        c.setInstanceFollowRedirects(false);
                        c.setConnectTimeout(12000);
                        c.setReadTimeout(12000);
                        c.setRequestProperty("User-Agent", AGENT);
                        c.setRequestProperty("Accept", "text/html,application/json;q=0.9,*/*;q=0.5");
                        c.setRequestProperty("Accept-Language", "en-NZ,en;q=0.9");
                        int code = c.getResponseCode();
                        String next = c.getHeaderField("Location");
                        if (code >= 300 && code < 400 && next != null) {
                            url = new URL(u, next).toString();
                            continue;
                        }
                        try (InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream()) {
                            ByteArrayOutputStream out = new ByteArrayOutputStream();
                            byte[] b = new byte[32768];
                            if (in != null) for (int n; out.size() < PAGE && (n = in.read(b)) > 0; ) out.write(b, 0, n);
                            call.resolve(new JSObject().put("status", code).put("url", url).put("body", new String(out.toByteArray(), StandardCharsets.UTF_8)));
                            return;
                        }
                    } finally {
                        c.disconnect();
                    }
                }
                throw new IOException("goes round in circles");
            } catch (Exception e) {
                call.reject("Could not read that page", "PAGE", e);
            }
        }).start();
    }

    /** Saves a backup in Downloads and keeps the newest three this app has made. */
    @PluginMethod
    public void backup(PluginCall call) {
        String data = call.getString("data", ""), name = call.getString("name", "");
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || data.isEmpty() || !name.matches("[\\w.-]{1,80}\\.json")) {
            call.reject("Not on this phone", "BACKUP");
            return;
        }
        new Thread(() -> {
            ContentResolver r = getContext().getContentResolver();
            Uri at = null, all = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, FOLDER);
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                at = r.insert(all, v);
                if (at == null) throw new IOException("no room");
                try (OutputStream out = r.openOutputStream(at)) {
                    if (out == null) throw new IOException("no room");
                    out.write(data.getBytes(StandardCharsets.UTF_8));
                }
                v.clear();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                r.update(at, v, null, null);
                // Only ones this app made, in its own folder, and only after the new one is safe.
                try (Cursor q = r.query(all, new String[] {MediaStore.MediaColumns._ID}, MediaStore.MediaColumns.RELATIVE_PATH + " = ? AND " + MediaStore.MediaColumns.OWNER_PACKAGE_NAME + " = ? AND " + MediaStore.MediaColumns.DISPLAY_NAME + " LIKE 'whats-cooking-auto-%'",
                        new String[] {FOLDER, getContext().getPackageName()}, MediaStore.MediaColumns._ID + " DESC")) {
                    for (int n = 0; q != null && q.moveToNext(); n++) if (n >= 3) r.delete(ContentUris.withAppendedId(all, q.getLong(0)), null, null);
                } catch (Exception ignored) {
                }
                call.resolve();
            } catch (Exception e) {
                if (at != null) try { r.delete(at, null, null); } catch (Exception ignored) {}
                call.reject("The backup did not save", "BACKUP", e);
            }
        }).start();
    }
}
