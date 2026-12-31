package nz.bbqrecipes.app;

import static org.junit.Assert.*;

import java.net.InetAddress;
import org.junit.Test;

public class ShareInCoreTest {

    private static final String ME = "nz.bbqrecipes.app";

    @Test
    public void onlyTakesFilesOtherAppsHandOver() {
        assertTrue(ShareInCore.allowed("content", "media", ME));
        assertTrue(ShareInCore.allowed("content", "com.instagram.fileprovider", ME));
        for (String[] x : new String[][] {{"file", ""}, {"file", "x"}, {"content", null}, {"content", ME + ".fileprovider"}, {"content", "0@" + ME + ".fileprovider"}, {"https", "a.com"}, {null, "a"}}) assertFalse(ShareInCore.allowed(x[0], x[1], ME));
    }

    @Test
    public void knowsPicturesAndVideos() {
        assertEquals(".jpg", ShareInCore.ending("image/jpeg"));
        assertEquals(".heic", ShareInCore.ending("image/heic"));
        assertEquals(".mp4", ShareInCore.ending("VIDEO/MP4"));
        assertNull(ShareInCore.ending("application/pdf"));
        assertNull(ShareInCore.ending(null));
    }

    @Test
    public void onlyReadsPublicPages() throws Exception {
        assertTrue(ShareInCore.webPage("https://www.instagram.com/reel/abc/?igsh=1"));
        for (String x : new String[] {"http://a.com", "file:///data", "https://localhost/", "https://a.com:8080/", "https://me@a.com/", "javascript:1", "", "https://a b"}) assertFalse(x, ShareInCore.webPage(x));
        for (String x : new String[] {"127.0.0.1", "10.0.0.1", "192.168.1.1", "172.16.0.1", "169.254.1.1", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1"}) assertFalse(x, ShareInCore.outside(InetAddress.getByName(x)));
        assertTrue(ShareInCore.outside(InetAddress.getByName("8.8.8.8")));
        assertTrue(ShareInCore.outside(InetAddress.getByName("2606:4700::1")));
    }
}
