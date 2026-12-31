package nz.bbqrecipes.app;

import static org.junit.Assert.*;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import org.junit.Test;

public class LongSoundCoreTest {

    private static short[] tone(int rate, int channels, double seconds, int volume) {
        short[] x = new short[(int) (rate * seconds) * channels];
        for (int i = 0; i < x.length; i++) x[i] = (short) (volume * Math.sin(2 * Math.PI * 440 * (i / channels) / rate));
        return x;
    }

    @Test
    public void keepsTheLengthAndPitchFromAnySpeed() {
        for (int rate : new int[] {8000, 16000, 22050, 44100, 48000}) for (int ch = 1; ch <= 2; ch++) {
            LongSoundCore.Mixer m = new LongSoundCore.Mixer(20);
            short[] x = tone(rate, ch, 2, 10000);
            for (int at = 0; at < x.length; at += 1024 * ch) {      // arrives in small lumps
                short[] part = java.util.Arrays.copyOfRange(x, at, Math.min(x.length, at + 1024 * ch));
                m.add(part, part.length, ch, rate, 0);
            }
            short[] y = m.taken();
            assertEquals(rate + "/" + ch, 32000, y.length, 2);
            int crossings = 0;
            for (int i = 1; i < y.length; i++) if (y[i - 1] < 0 && y[i] >= 0) crossings++;
            assertEquals(880, crossings, 3);
            assertTrue(LongSoundCore.loud(y, 0, y.length) > .15);
        }
    }

    @Test
    public void skipsWhatCameBeforeAndStopsWhenFull() {
        LongSoundCore.Mixer m = new LongSoundCore.Mixer(1);
        short[] x = tone(16000, 1, 3, 9000);
        m.add(x, x.length, 1, 16000, 32000);
        assertTrue(m.full());
        assertEquals(x[32005], m.taken()[5]);
        LongSoundCore.Mixer n = new LongSoundCore.Mixer(1);
        n.add(x, x.length, 1, 16000, 99999);
        assertEquals(0, n.taken().length);
    }

    @Test
    public void cutsWhereItIsQuiet() {
        short[] x = tone(16000, 1, 20, 9000);
        for (int i = 17 * 16000; i < 17 * 16000 + 6400; i++) x[i] = 0;
        assertEquals(17.2 * 16000, LongSoundCore.cut(x), 2400);
    }

    @Test
    public void writesAProperWav() {
        byte[] w = LongSoundCore.wav(new short[] {1, -2, 3}, 2);
        ByteBuffer b = ByteBuffer.wrap(w).order(ByteOrder.LITTLE_ENDIAN);
        assertEquals(48, w.length);
        assertEquals("RIFF", new String(w, 0, 4));
        assertEquals(40, b.getInt(4));
        assertEquals(16000, b.getInt(24));
        assertEquals(4, b.getInt(40));
        assertEquals(-2, b.getShort(46));
    }
}
