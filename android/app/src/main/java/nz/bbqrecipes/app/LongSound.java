package nz.bbqrecipes.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.media.AudioFormat;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;
import android.media.MediaMuxer;
import android.net.Uri;
import android.os.Build;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Takes only the sound, and a few pictures, out of a long video, without copying the video. */
final class LongSound {

    interface Progress {
        void at(int percent);
    }

    private LongSound() {}

    /** How long it is in milliseconds, or 0 if it cannot be told. */
    static long length(Context c, Uri u) {
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try {
            m.setDataSource(c, u);
            String d = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            return d == null ? 0 : Long.parseLong(d);
        } catch (Exception e) {
            return 0;
        } finally {
            try {
                m.release();
            } catch (Exception ignored) {
            }
        }
    }

    private static int soundTrack(MediaExtractor x) {
        for (int i = 0; i < x.getTrackCount(); i++) {
            String t = x.getTrackFormat(i).getString(MediaFormat.KEY_MIME);
            if (t != null && t.startsWith("audio/")) return i;
        }
        return -1;
    }

    /** Moves the sound into its own file just as it is. A 45 minute talk comes to about 40 MB. */
    static void pull(Context c, Uri from, File to, long lengthMs, Progress p) throws IOException {
        MediaExtractor x = new MediaExtractor();
        MediaMuxer m = null;
        boolean started = false;
        try {
            x.setDataSource(c, from, null);
            int track = soundTrack(x);
            if (track < 0) throw new IOException("no sound");
            x.selectTrack(track);
            MediaFormat f = x.getTrackFormat(track);
            m = new MediaMuxer(to.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            int out = m.addTrack(f);
            m.start();
            started = true;
            ByteBuffer b = ByteBuffer.allocate(1 << 20);
            MediaCodec.BufferInfo i = new MediaCodec.BufferInfo();
            long first = -1;
            int said = -1, all = 0;
            for (int n; (n = x.readSampleData(b, 0)) >= 0; x.advance()) {
                if (first < 0) first = x.getSampleTime();
                i.set(0, n, Math.max(0, x.getSampleTime() - first), MediaCodec.BUFFER_FLAG_KEY_FRAME);
                m.writeSampleData(out, b, i);
                all++;
                int now = lengthMs > 0 ? (int) Math.min(99, i.presentationTimeUs / 10 / lengthMs) : 0;
                if (now != said) p.at(said = now);
            }
            if (all == 0) throw new IOException("no sound");
            m.stop();
            started = false;
        } catch (IllegalStateException | IllegalArgumentException e) {
            throw new IOException("sound of a kind this cannot read", e);
        } finally {
            if (m != null) {
                try {
                    if (started) m.stop();
                } catch (Exception ignored) {
                }
                m.release();
            }
            x.release();
        }
    }

    /** Pictures spread evenly over the video, for words that are only on the screen. */
    static int pictures(Context c, Uri u, File dir, long lengthMs, int count) {
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        int made = 0;
        try {
            m.setDataSource(c, u);
            for (int i = 0; i < count; i++) {
                long at = lengthMs * 1000 * (2L * i + 1) / (2L * count);
                Bitmap b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1 ? m.getScaledFrameAtTime(at, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, 960, 960) : m.getFrameAtTime(at, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                if (b == null) continue;
                try (FileOutputStream o = new FileOutputStream(new File(dir, "still-" + (100 + i) + ".jpg"))) {
                    b.compress(Bitmap.CompressFormat.JPEG, 80, o);
                    made++;
                }
                b.recycle();
            }
        } catch (Exception ignored) {
        } finally {
            try {
                m.release();
            } catch (Exception ignored) {
            }
        }
        return made;
    }

    static final class Piece {
        byte[] wav;
        double loud;
        long next;
        boolean last;
    }

    /** Up to 20 seconds of the sound from "from" (in milliseconds) as a 16 kHz WAV, cut at a quiet moment. */
    static Piece piece(File file, long from) throws IOException {
        MediaExtractor x = new MediaExtractor();
        MediaCodec d = null;
        try {
            x.setDataSource(file.getAbsolutePath());
            int track = soundTrack(x);
            if (track < 0) throw new IOException("no sound");
            x.selectTrack(track);
            MediaFormat f = x.getTrackFormat(track);
            x.seekTo(from * 1000, MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
            d = MediaCodec.createDecoderByType(f.getString(MediaFormat.KEY_MIME));
            d.configure(f, null, null, 0);
            d.start();
            LongSoundCore.Mixer mix = new LongSoundCore.Mixer(20);
            MediaCodec.BufferInfo i = new MediaCodec.BufferInfo();
            int rate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE), channels = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            boolean fed = false, end = false, floats = false;
            long idle = System.currentTimeMillis();
            while (!end && !mix.full()) {
                if (System.currentTimeMillis() - idle > 10000) throw new IOException("the phone could not play the sound");
                if (!fed) {
                    int in = d.dequeueInputBuffer(5000);
                    if (in >= 0) {
                        int n = x.readSampleData(d.getInputBuffer(in), 0);
                        if (n < 0) {
                            d.queueInputBuffer(in, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                            fed = true;
                        } else {
                            d.queueInputBuffer(in, 0, n, x.getSampleTime(), 0);
                            x.advance();
                        }
                    }
                }
                int out = d.dequeueOutputBuffer(i, 5000);
                if (out == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat now = d.getOutputFormat();
                    rate = now.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                    channels = now.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                    floats = now.containsKey(MediaFormat.KEY_PCM_ENCODING) && now.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT;
                } else if (out >= 0) {
                    idle = System.currentTimeMillis();
                    if (i.size > 0) {
                        ByteBuffer b = d.getOutputBuffer(out);
                        b.position(i.offset);
                        b.limit(i.offset + i.size);
                        b.order(ByteOrder.nativeOrder());
                        short[] s = new short[i.size / (floats ? 4 : 2)];
                        if (floats) for (int k = 0; k < s.length; k++) s[k] = (short) (Math.max(-1, Math.min(1, b.getFloat())) * 32767);
                        else b.asShortBuffer().get(s);
                        long early = from * 1000 - i.presentationTimeUs;
                        mix.add(s, s.length, channels, rate, early > 0 ? (int) (early * rate / 1000000) : 0);
                    }
                    end = (i.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0;
                    d.releaseOutputBuffer(out, false);
                }
            }
            short[] all = mix.taken();
            Piece p = new Piece();
            p.last = !mix.full();
            int cut = p.last ? all.length : LongSoundCore.cut(all);
            p.loud = LongSoundCore.loud(all, 0, cut);
            p.next = from + cut * 1000L / LongSoundCore.RATE;
            p.wav = LongSoundCore.wav(all, cut);
            return p;
        } catch (IllegalStateException | IllegalArgumentException e) {
            throw new IOException("the phone could not play the sound", e);
        } finally {
            if (d != null) d.release();
            x.release();
        }
    }
}
