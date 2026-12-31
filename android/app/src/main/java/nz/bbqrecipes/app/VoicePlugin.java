package nz.bbqrecipes.app;

import android.speech.tts.TextToSpeech;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/** Reads a cooking step out loud with the phone's own voice. */
@CapacitorPlugin(name = "Voice")
public class VoicePlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ready = false;
    private PluginCall first;

    @PluginMethod
    public synchronized void say(PluginCall call) {
        if (ready) {
            speak(call);
            return;
        }
        if (first != null) first.resolve();
        first = call;
        if (tts != null) return;
        tts = new TextToSpeech(getContext(), status -> begin(status == TextToSpeech.SUCCESS));
    }

    private synchronized void begin(boolean ok) {
        if (ok) {
            // The phone's own language if it is English, otherwise a voice for New Zealand or any English.
            Locale own = Locale.getDefault();
            for (Locale l : new Locale[] {"en".equals(own.getLanguage()) ? own : new Locale("en", "NZ"), new Locale("en", "NZ"), Locale.UK, Locale.ENGLISH}) {
                if (tts.setLanguage(l) >= TextToSpeech.LANG_AVAILABLE) {
                    ready = true;
                    break;
                }
            }
            tts.setSpeechRate(0.95f);
        }
        PluginCall c = first;
        first = null;
        if (ready) {
            if (c != null) speak(c);
        } else {
            tts.shutdown();
            tts = null;
            if (c != null) c.reject("This phone has no voice to read with", "VOICE");
        }
    }

    private void speak(PluginCall call) {
        String text = call.getString("text", "");
        int most = TextToSpeech.getMaxSpeechInputLength() - 1;
        tts.stop();
        for (int i = 0, n = 0; i < text.length() && n < 5; n++) {
            int end = Math.min(text.length(), i + most);
            tts.speak(text.substring(i, end), n == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, null, "step" + n);
            i = end;
        }
        call.resolve();
    }

    @PluginMethod
    public synchronized void stop(PluginCall call) {
        if (first != null) {
            first.resolve();
            first = null;
        }
        if (tts != null && ready) tts.stop();
        call.resolve();
    }

    @Override
    protected synchronized void handleOnDestroy() {
        if (tts != null) tts.shutdown();
        tts = null;
        ready = false;
    }
}
