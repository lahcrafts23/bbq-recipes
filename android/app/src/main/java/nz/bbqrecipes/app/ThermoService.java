package nz.bbqrecipes.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/** Watches the thermometer while a cook is tracked, with the phone locked or another app open. */
public class ThermoService extends Service {

    static final String START = "start", STOP = "stop";
    private static final String WATCH = "thermo", ALARM = "thermo-alarm", CALM = "thermo-calm";
    private static final int ID = 7100, FIRST = 7101;
    private static final long EVERY = 30000, RING = 60000;

    static final ThermoCore core = new ThermoCore();
    static volatile boolean running = false;

    private HandlerThread thread;
    private Handler handler;
    private PowerManager.WakeLock awake;

    static File file(Context c) {
        return new File(c.getNoBackupFilesDir(), "thermo.json");
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        channels(this);
        thread = new HandlerThread("thermo");
        thread.start();
        handler = new Handler(thread.getLooper());
        awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bbq:thermo");
        awake.setReferenceCounted(false);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String what = intent == null ? "" : String.valueOf(intent.getAction());
        try {
            // Android wants this straight away, whatever comes next.
            Notification n = watching("Reading the thermometer\u2026");
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(ID, n);
        } catch (RuntimeException e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (what.equals(STOP)) {
            finish();
            return START_NOT_STICKY;
        }
        synchronized (core) {
            try {
                if (intent == null) core.load(new String(Files.readAllBytes(file(this).toPath()), StandardCharsets.UTF_8));
                else core.configure(new JSONObject(intent.getStringExtra("config")));
                keep();
            } catch (IOException | JSONException | RuntimeException e) {
                finish();
                return START_NOT_STICKY;
            }
        }
        running = true;
        awake.acquire(ThermoCore.LONGEST + ThermoCore.MIN);
        handler.removeCallbacks(tick);
        handler.post(tick);
        return START_STICKY;
    }

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            long now = System.currentTimeMillis();
            synchronized (core) {
                if (now - core.started() > ThermoCore.LONGEST) {
                    finish();
                    return;
                }
                for (ThermoCore.Alarm a : core.step(ThermoService::fetch, now)) ring(ThermoService.this, a);
                keep();
                getSystemService(NotificationManager.class).notify(ID, watching(core.line()));
            }
            handler.postDelayed(this, EVERY);
        }
    };

    private void keep() {
        try {
            Files.write(file(this).toPath(), core.save().getBytes(StandardCharsets.UTF_8));
        } catch (IOException | JSONException ignored) {
            // Only needed if the phone stops the app part way through a cook.
        }
    }

    /** The start time of the last cook that was stopped on purpose, so the page can tell that from the phone closing the app. */
    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("thermo", MODE_PRIVATE);
    }

    private void finish() {
        running = false;
        prefs(this).edit().putLong("stopped", core.started()).apply();
        handler.removeCallbacks(tick);
        file(this).delete();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        running = false;
        if (awake.isHeld()) awake.release();
        thread.quitSafely();
        super.onDestroy();
    }

    private static String fetch(String url, Map<String, String> headers) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(12000);
            c.setReadTimeout(12000);
            for (Map.Entry<String, String> h : headers.entrySet()) c.setRequestProperty(h.getKey(), h.getValue());
            InputStream in = c.getResponseCode() < 400 ? c.getInputStream() : c.getErrorStream();
            if (in == null) throw new IOException("empty");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return out.toString("UTF-8");
        } finally {
            c.disconnect();
        }
    }

    static void channels(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(WATCH, "Tracking a cook", NotificationManager.IMPORTANCE_LOW));
        m.createNotificationChannel(new NotificationChannel(CALM, "Alarms that have finished ringing", NotificationManager.IMPORTANCE_LOW));
        NotificationChannel a = new NotificationChannel(ALARM, "Thermometer alarms", NotificationManager.IMPORTANCE_HIGH);
        Uri sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        a.setSound(sound, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        a.enableVibration(true);
        a.setVibrationPattern(new long[] { 0, 600, 300, 600, 300, 600 });
        a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        m.createNotificationChannel(a);
    }

    private static PendingIntent open(Context c) {
        Intent i = new Intent(c, MainActivity.class).setAction("thermo").putExtra("open", "thermo").addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 1, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification watching(String text) {
        PendingIntent stop = PendingIntent.getService(this, 2, new Intent(this, ThermoService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, WATCH).setSmallIcon(R.drawable.ic_stat_bbq).setContentTitle("Tracking your cook").setContentText(text).setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(open(this)).addAction(0, "Stop tracking", stop).build();
    }

    private static Notification alarm(Context c, ThermoCore.Alarm a, boolean loud) {
        Notification n = new NotificationCompat.Builder(c, loud ? ALARM : CALM).setSmallIcon(R.drawable.ic_stat_bbq).setContentTitle(a.title).setContentText(a.body).setStyle(new NotificationCompat.BigTextStyle().bigText(a.body))
            .setCategory(NotificationCompat.CATEGORY_ALARM).setPriority(loud ? NotificationCompat.PRIORITY_MAX : NotificationCompat.PRIORITY_LOW).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setAutoCancel(true).setContentIntent(open(c)).build();
        if (loud) n.flags |= Notification.FLAG_INSISTENT; // keeps ringing until it is touched
        return n;
    }

    /** Rings for up to a minute, or until it is opened or swiped away, then stays there without the noise. */
    static void ring(Context c, ThermoCore.Alarm a) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        int id = FIRST + (a.key.startsWith("p") ? a.key.charAt(1) - '0' : a.key.equals("lost") ? 4 : 5);
        m.cancel(id);
        m.notify(id, alarm(c, a, true));
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            for (StatusBarNotification s : m.getActiveNotifications()) if (s.getId() == id && a.title.contentEquals(String.valueOf(s.getNotification().extras.getCharSequence(Notification.EXTRA_TITLE)))) {
                m.cancel(id);
                m.notify(id, alarm(c, a, false));
            }
        }, RING);
    }
}
