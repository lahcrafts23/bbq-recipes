package nz.bbqrecipes.app;

import java.net.InetAddress;
import java.net.URI;
import java.util.Locale;

/** The rules for what may come in from other apps, kept apart from Android so they can be tested. */
final class ShareInCore {

    private ShareInCore() {}

    /** Only a content link from another app. A file link, or one to this app's own files, could be a trick to read private data. */
    static boolean allowed(String scheme, String authority, String ownPackage) {
        if (!"content".equals(scheme) || authority == null || authority.isEmpty()) return false;
        String host = authority.substring(authority.lastIndexOf('@') + 1);
        return !host.equals(ownPackage) && !host.startsWith(ownPackage + ".");
    }

    /** The file ending for a kind of picture or video, or null if it is neither. */
    static String ending(String type) {
        String t = type == null ? "" : type.toLowerCase(Locale.ROOT);
        if (t.startsWith("image/")) return t.contains("png") ? ".png" : t.contains("webp") ? ".webp" : t.contains("hei") ? ".heic" : ".jpg";
        if (t.startsWith("video/")) return t.contains("webm") ? ".webm" : t.contains("3gpp") ? ".3gp" : ".mp4";
        return null;
    }

    /** A secure web address with a normal name in it. */
    static boolean webPage(String url) {
        try {
            URI u = new URI(url);
            return "https".equalsIgnoreCase(u.getScheme()) && u.getHost() != null && u.getHost().contains(".") && u.getUserInfo() == null && (u.getPort() == -1 || u.getPort() == 443);
        } catch (Exception e) {
            return false;
        }
    }

    /** Not the phone itself, nor anything else on the home network. */
    static boolean outside(InetAddress a) {
        byte[] b = a.getAddress();
        boolean local6 = b.length == 16 && (b[0] & 0xfe) == 0xfc;
        boolean shared4 = b.length == 4 && (b[0] & 0xff) == 100 && (b[1] & 0xc0) == 64;
        return !(a.isLoopbackAddress() || a.isAnyLocalAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress() || a.isMulticastAddress() || local6 || shared4);
    }
}
