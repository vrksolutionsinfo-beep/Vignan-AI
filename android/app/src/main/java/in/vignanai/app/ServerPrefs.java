package in.vignanai.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.text.TextUtils;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import java.net.URI;

public final class ServerPrefs {
    private static final String PREFS = "vignan_server_prefs";
    private static final String KEY_SERVER_URL = "server_url";

    private ServerPrefs() {
    }

    @NonNull
    public static String getDefaultUrl() {
        String normalized = normalizeUrl(BuildConfig.DEFAULT_SERVER_URL);
        return normalized != null ? normalized : "http://192.168.55.104:3000";
    }

    @NonNull
    public static String getServerUrl(@NonNull Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String saved = prefs.getString(KEY_SERVER_URL, null);
        String normalized = normalizeUrl(saved);
        if (normalized != null && isAllowedByBuild(normalized)) {
            return normalized;
        }
        return getDefaultUrl();
    }

    public static boolean setServerUrl(@NonNull Context context, @Nullable String raw) {
        String normalized = normalizeUrl(raw);
        if (normalized == null || !isAllowedByBuild(normalized)) {
            return false;
        }
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_SERVER_URL, normalized)
                .apply();
        return true;
    }

    public static void resetServerUrl(@NonNull Context context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit()
                .remove(KEY_SERVER_URL)
                .apply();
    }

    @Nullable
    public static String normalizeUrl(@Nullable String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim();
        if (TextUtils.isEmpty(trimmed) || trimmed.contains(" ") || trimmed.contains("\n") || trimmed.contains("\r")) {
            return null;
        }
        try {
            URI parsed = URI.create(trimmed);
            String scheme = parsed.getScheme();
            String host = parsed.getHost();
            if (scheme == null || host == null) return null;
            scheme = scheme.toLowerCase(java.util.Locale.ROOT);
            if (!"http".equals(scheme) && !"https".equals(scheme)) return null;
            int port = parsed.getPort();
            StringBuilder out = new StringBuilder();
            out.append(scheme).append("://").append(host);
            if (port != -1 && !(("http".equals(scheme) && port == 80) || ("https".equals(scheme) && port == 443))) {
                out.append(":").append(port);
            }
            return out.toString();
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    public static boolean isAllowedByBuild(@NonNull String normalizedUrl) {
        if (BuildConfig.DEBUG) {
            return true;
        }
        return normalizedUrl.startsWith("https://");
    }

    public static boolean isSameOrigin(@NonNull String baseUrl, @Nullable Uri target) {
        if (target == null) return false;
        try {
            Uri base = Uri.parse(baseUrl);
            String bScheme = safeLower(base.getScheme());
            String tScheme = safeLower(target.getScheme());
            String bHost = safeLower(base.getHost());
            String tHost = safeLower(target.getHost());
            if (!bScheme.equals(tScheme) || bHost.isEmpty() || !bHost.equals(tHost)) {
                return false;
            }
            return effectivePort(base) == effectivePort(target);
        } catch (Exception ex) {
            return false;
        }
    }

    private static int effectivePort(@NonNull Uri uri) {
        int port = uri.getPort();
        if (port != -1) return port;
        return "https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
    }

    @NonNull
    private static String safeLower(@Nullable String value) {
        return value == null ? "" : value.toLowerCase(java.util.Locale.ROOT);
    }
}
