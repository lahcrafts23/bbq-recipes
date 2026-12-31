package nz.bbqrecipes.app;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** The sums for a long recording's sound, kept apart from Android so they can be tested. */
final class LongSoundCore {

    static final int RATE = 16000;

    private LongSoundCore() {}

    /** Collects sound of any speed and any number of channels as one channel at 16 kHz. */
    static final class Mixer {

        private final short[] out;
        private int n = 0;
        private double gap = 0, sum = 0, count = 0;

        Mixer(int seconds) {
            out = new short[seconds * RATE];
        }

        boolean full() {
            return n >= out.length;
        }

        /** Takes frames from "skip" on. Each new sample is the average of the old ones it covers. */
        void add(short[] pcm, int length, int channels, int rate, int skip) {
            double step = RATE / (double) rate;
            for (int f = skip; (f + 1) * channels <= length && !full(); f++) {
                int v = 0;
                for (int c = 0; c < channels; c++) v += pcm[f * channels + c];
                double one = v / (double) channels;
                sum += one;
                count++;
                gap += step;
                while (gap >= 1 - 1e-9 && !full()) {
                    out[n++] = (short) Math.round(sum / count);
                    gap -= 1;
                    if (gap < 1 - 1e-9) {
                        sum = 0;
                        count = 0;
                    }
                }
            }
        }

        short[] taken() {
            return java.util.Arrays.copyOf(out, n);
        }
    }

    static double loud(short[] x, int from, int to) {
        double s = 0;
        for (int i = from; i < to; i++) s += (double) x[i] * x[i];
        return Math.sqrt(s / Math.max(1, to - from)) / 32768;
    }

    /** Where to cut: the quietest moment in the last four seconds, so a word is not split in two. */
    static int cut(short[] x) {
        int best = x.length, win = RATE / 5;
        double least = Double.MAX_VALUE;
        for (int p = Math.max(RATE, x.length - 4 * RATE); p + win <= x.length; p += RATE / 10) {
            double l = loud(x, p, p + win);
            if (l < least) {
                least = l;
                best = p + win / 2;
            }
        }
        return best;
    }

    static byte[] wav(short[] x, int length) {
        ByteBuffer b = ByteBuffer.allocate(44 + length * 2).order(ByteOrder.LITTLE_ENDIAN);
        b.put(new byte[] {'R', 'I', 'F', 'F'}).putInt(36 + length * 2).put(new byte[] {'W', 'A', 'V', 'E', 'f', 'm', 't', ' '});
        b.putInt(16).putShort((short) 1).putShort((short) 1).putInt(RATE).putInt(RATE * 2).putShort((short) 2).putShort((short) 16);
        b.put(new byte[] {'d', 'a', 't', 'a'}).putInt(length * 2);
        for (int i = 0; i < length; i++) b.putShort(x[i]);
        return b.array();
    }
}
