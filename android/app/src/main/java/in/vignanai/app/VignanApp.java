package in.vignanai.app;

import android.app.Application;
import android.webkit.WebView;

public final class VignanApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        try {
            if (BuildConfig.DEBUG) {
                WebView.setWebContentsDebuggingEnabled(true);
            }
        } catch (Throwable ignored) {
            // Never crash on older or restricted WebView implementations
        }
    }
}
