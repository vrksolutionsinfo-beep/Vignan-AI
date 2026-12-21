package in.vignanai.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.text.InputType;
import android.text.TextUtils;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import java.io.File;
import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public final class MainActivity extends AppCompatActivity {
    private static final String ACTION_OPEN_PATH = "in.vignanai.app.OPEN_PATH";
    private static final String ACTION_SERVER_SETTINGS = "in.vignanai.app.SERVER_SETTINGS";
    private static final String EXTRA_TARGET_PATH = "target_path";
    private static final String STATE_CAMERA_URI = "state_camera_uri";
    private static final String STATE_CURRENT_URL = "state_current_url";
    private static final String DEFAULT_START_PATH = "/home?source=pwa";
    private static final long LOAD_TIMEOUT_MS = 18_000L;
    private static final long EXIT_WINDOW_MS = 2_000L;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable loadTimeoutTask = this::onLoadTimedOut;

    private FrameLayout rootContainer;
    private FrameLayout webContainer;
    private SwipeRefreshLayout swipeRefresh;
    private ProgressBar progressBar;
    private LinearLayout splashOverlay;
    private ScrollView errorOverlay;
    private TextView errorMessage;
    private TextView errorServerLabel;

    @Nullable
    private WebView webView;
    @Nullable
    private ValueCallback<Uri[]> pendingFileCallback;
    @Nullable
    private WebChromeClient.FileChooserParams pendingFileParams;
    @Nullable
    private Uri pendingCameraUri;
    @Nullable
    private String pendingGeoOrigin;
    @Nullable
    private GeolocationPermissions.Callback pendingGeoCallback;

    private boolean mainFrameFailed = false;
    private boolean firstPageLoaded = false;
    private boolean isShowingError = false;
    private long lastBackPressMs = 0L;
    @Nullable
    private String lastAttemptedUrl;
    private String baseUrl;

    private final ActivityResultLauncher<Intent> fileChooserLauncher =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
                ValueCallback<Uri[]> callback = pendingFileCallback;
                pendingFileCallback = null;
                pendingFileParams = null;
                Uri cameraUri = pendingCameraUri;
                pendingCameraUri = null;
                if (callback == null) {
                    return;
                }
                Uri[] results = extractSelectedUris(result.getResultCode(), result.getData(), cameraUri);
                try {
                    callback.onReceiveValue(results);
                } catch (Throwable ignored) {
                    // Guard against WebView already destroyed
                }
            });

    private final ActivityResultLauncher<String[]> locationPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestMultiplePermissions(), grants -> {
                GeolocationPermissions.Callback cb = pendingGeoCallback;
                String origin = pendingGeoOrigin;
                pendingGeoCallback = null;
                pendingGeoOrigin = null;
                if (cb == null || origin == null) return;
                boolean fine = Boolean.TRUE.equals(grants.get(Manifest.permission.ACCESS_FINE_LOCATION));
                boolean coarse = Boolean.TRUE.equals(grants.get(Manifest.permission.ACCESS_COARSE_LOCATION));
                boolean granted = fine || coarse;
                try {
                    cb.invoke(origin, granted, false);
                } catch (Throwable ignored) {
                    // Guard against WebView destroyed
                }
            });

    private final ActivityResultLauncher<String> cameraPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), granted -> {
                WebChromeClient.FileChooserParams params = pendingFileParams;
                if (pendingFileCallback == null) return;
                launchFileChooserIntent(params, Boolean.TRUE.equals(granted));
            });

    private final ActivityResultLauncher<String> notificationPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), ignored -> {
                // Notification permission is optional; never block app use
            });

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        if (savedInstanceState != null) {
            String savedCam = savedInstanceState.getString(STATE_CAMERA_URI);
            if (!TextUtils.isEmpty(savedCam)) {
                pendingCameraUri = Uri.parse(savedCam);
            }
            lastAttemptedUrl = savedInstanceState.getString(STATE_CURRENT_URL);
        }

        baseUrl = ServerPrefs.getServerUrl(this);
        cleanupOldTempPhotos();
        bindViews();
        startSplashAnimation();
        applyEdgeToEdgeInsets();
        setupBackNavigation();
        createAndAttachWebView();
        requestOptionalNotificationPermission();

        if (handleShortcutIntent(getIntent())) {
            return;
        }
        String initialUrl = !TextUtils.isEmpty(lastAttemptedUrl) ? lastAttemptedUrl : buildStartUrl(DEFAULT_START_PATH);
        loadPage(initialUrl);
    }

    private void bindViews() {
        rootContainer = findViewById(R.id.root_container);
        webContainer = findViewById(R.id.web_container);
        swipeRefresh = findViewById(R.id.swipe_refresh);
        progressBar = findViewById(R.id.progress_bar);
        splashOverlay = findViewById(R.id.splash_overlay);
        errorOverlay = findViewById(R.id.error_overlay);
        errorMessage = findViewById(R.id.error_message);
        errorServerLabel = findViewById(R.id.error_server_label);

        swipeRefresh.setColorSchemeResources(R.color.brand_green);
        swipeRefresh.setOnChildScrollUpCallback((parent, child) ->
                webView == null || webView.getScrollY() > 0 || isShowingError);
        swipeRefresh.setOnRefreshListener(() -> {
            if (webView == null) {
                swipeRefresh.setRefreshing(false);
                createAndAttachWebView();
                loadPage(buildStartUrl(DEFAULT_START_PATH));
                return;
            }
            mainFrameFailed = false;
            if (isShowingError || TextUtils.isEmpty(webView.getUrl()) || "about:blank".equals(webView.getUrl())) {
                loadPage(!TextUtils.isEmpty(lastAttemptedUrl) ? lastAttemptedUrl : buildStartUrl(DEFAULT_START_PATH));
            } else {
                scheduleLoadTimeout();
                webView.reload();
            }
        });

        findViewById(R.id.btn_retry).setOnClickListener(v -> {
            hideError();
            if (webView == null) {
                createAndAttachWebView();
            }
            String target = !TextUtils.isEmpty(lastAttemptedUrl) ? lastAttemptedUrl : buildStartUrl(DEFAULT_START_PATH);
            loadPage(target);
        });

        findViewById(R.id.btn_server_settings).setOnClickListener(v -> showServerUrlDialog());
    }

    private void applyEdgeToEdgeInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer, (view, windowInsets) -> {
            Insets insets = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            view.setPadding(insets.left, insets.top, insets.right, insets.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
    }

    private void setupBackNavigation() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (isShowingError && webView != null && webView.canGoBack()) {
                    hideError();
                    webView.goBack();
                    return;
                }
                if (webView != null && webView.canGoBack() && !isShowingError) {
                    webView.goBack();
                    return;
                }
                long now = SystemClock.elapsedRealtime();
                if (now - lastBackPressMs < EXIT_WINDOW_MS) {
                    finish();
                } else {
                    lastBackPressMs = now;
                    Toast.makeText(MainActivity.this, R.string.exit_confirm, Toast.LENGTH_SHORT).show();
                }
            }
        });
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void createAndAttachWebView() {
        destroyWebViewOnly();
        WebView wv;
        try {
            wv = new WebView(this);
        } catch (Throwable ex) {
            showError(getString(R.string.error_body_default));
            return;
        }
        wv.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        wv.setBackgroundColor(ContextCompat.getColor(this, R.color.bg_surface));
        wv.setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);

        WebSettings settings = wv.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setSupportZoom(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMixedContentMode(BuildConfig.DEBUG
                ? WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                : WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        String ua = settings.getUserAgentString();
        if (ua != null && !ua.contains("VignanAI-Android")) {
            settings.setUserAgentString(ua + " VignanAI-Android/" + BuildConfig.VERSION_NAME);
        }

        try {
            CookieManager cm = CookieManager.getInstance();
            cm.setAcceptCookie(true);
            cm.setAcceptThirdPartyCookies(wv, true);
        } catch (Throwable ignored) {
            // Older WebView fallback
        }

        wv.setWebViewClient(new VignanWebViewClient());
        wv.setWebChromeClient(new VignanWebChromeClient());
        wv.setDownloadListener(new SafeDownloadListener());

        webView = wv;
        webContainer.removeAllViews();
        webContainer.addView(wv);
    }

    private void loadPage(@NonNull String url) {
        if (webView == null) {
            showError(getString(R.string.error_body_default));
            return;
        }
        mainFrameFailed = false;
        lastAttemptedUrl = url;
        if (!hasNetwork()) {
            showError(getString(R.string.error_body_default));
            return;
        }
        scheduleLoadTimeout();
        try {
            webView.loadUrl(url);
        } catch (Throwable ex) {
            cancelLoadTimeout();
            showError(getString(R.string.error_body_default));
        }
    }

    @NonNull
    private String buildStartUrl(@NonNull String path) {
        String safePath = path.startsWith("/") ? path : "/" + path;
        return baseUrl + safePath;
    }

    @Override
    protected void onNewIntent(@NonNull Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShortcutIntent(intent);
    }

    private boolean handleShortcutIntent(@Nullable Intent intent) {
        if (intent == null || intent.getAction() == null) return false;
        String action = intent.getAction();
        if (ACTION_SERVER_SETTINGS.equals(action)) {
            showServerUrlDialog();
            return true;
        }
        if (ACTION_OPEN_PATH.equals(action)) {
            String path = intent.getStringExtra(EXTRA_TARGET_PATH);
            if (!TextUtils.isEmpty(path)) {
                hideError();
                loadPage(buildStartUrl(path));
                return true;
            }
        }
        return false;
    }

    private void requestOptionalNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                try {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS);
                } catch (Throwable ignored) {
                    // Never crash if permission dialog cannot launch
                }
            }
        }
    }

    private void showServerUrlDialog() {
        if (isFinishing() || isDestroyed()) return;

        int pad = dp(20);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(pad, dp(8), pad, 0);

        EditText input = new EditText(this);
        input.setHint(R.string.server_dialog_hint);
        input.setText(baseUrl);
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setSelection(input.getText().length());
        box.addView(input);

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle(R.string.server_dialog_title)
                .setMessage(R.string.server_dialog_message)
                .setView(box)
                .setPositiveButton(R.string.btn_save, null)
                .setNeutralButton(R.string.btn_reset_default, (d, which) -> {
                    ServerPrefs.resetServerUrl(this);
                    baseUrl = ServerPrefs.getServerUrl(this);
                    Toast.makeText(this, R.string.server_saved, Toast.LENGTH_SHORT).show();
                    hideError();
                    loadPage(buildStartUrl(DEFAULT_START_PATH));
                })
                .setNegativeButton(R.string.btn_cancel, null)
                .create();

        dialog.setOnShowListener(d -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String candidate = input.getText() != null ? input.getText().toString() : "";
            if (!ServerPrefs.setServerUrl(this, candidate)) {
                input.setError(getString(R.string.server_invalid_url));
                return;
            }
            baseUrl = ServerPrefs.getServerUrl(this);
            dialog.dismiss();
            Toast.makeText(this, R.string.server_saved, Toast.LENGTH_SHORT).show();
            hideError();
            firstPageLoaded = false;
            splashOverlay.setVisibility(View.VISIBLE);
            loadPage(buildStartUrl(DEFAULT_START_PATH));
        }));

        dialog.show();
    }

    private void startSplashAnimation() {
        View logo = findViewById(R.id.splash_logo);
        View halo = findViewById(R.id.splash_halo);
        View title = findViewById(R.id.splash_title);
        View subtitle = findViewById(R.id.splash_subtitle);
        if (logo != null) {
            logo.setScaleX(0.78f);
            logo.setScaleY(0.78f);
            logo.setAlpha(0f);
            logo.animate().scaleX(1f).scaleY(1f).alpha(1f).setDuration(550L)
                    .setInterpolator(new android.view.animation.OvershootInterpolator(1.3f)).start();
        }
        if (halo != null) {
            halo.setAlpha(0.5f);
            halo.animate().scaleX(1.16f).scaleY(1.16f).alpha(0.95f).setDuration(900L).start();
        }
        if (title != null) {
            title.setTranslationY(18f);
            title.setAlpha(0f);
            title.animate().translationY(0f).alpha(1f).setStartDelay(160L).setDuration(420L).start();
        }
        if (subtitle != null) {
            subtitle.setTranslationY(14f);
            subtitle.setAlpha(0f);
            subtitle.animate().translationY(0f).alpha(1f).setStartDelay(260L).setDuration(420L).start();
        }
    }

    private void hideSplashSmoothly() {
        if (splashOverlay.getVisibility() != View.VISIBLE) return;
        splashOverlay.animate().cancel();
        splashOverlay.animate()
                .alpha(0f)
                .scaleX(1.03f)
                .scaleY(1.03f)
                .setDuration(280L)
                .withEndAction(() -> {
                    splashOverlay.setVisibility(View.GONE);
                    splashOverlay.setAlpha(1f);
                    splashOverlay.setScaleX(1f);
                    splashOverlay.setScaleY(1f);
                })
                .start();
    }

    private void showError(@NonNull String message) {
        isShowingError = true;
        cancelLoadTimeout();
        swipeRefresh.setRefreshing(false);
        progressBar.setVisibility(View.GONE);
        splashOverlay.animate().cancel();
        splashOverlay.setVisibility(View.GONE);
        splashOverlay.setAlpha(1f);
        splashOverlay.setScaleX(1f);
        splashOverlay.setScaleY(1f);
        errorMessage.setText(message);
        errorServerLabel.setText(getString(R.string.server_current_label, baseUrl));
        errorOverlay.setVisibility(View.VISIBLE);
    }

    private void hideError() {
        isShowingError = false;
        errorOverlay.setVisibility(View.GONE);
    }

    private void scheduleLoadTimeout() {
        mainHandler.removeCallbacks(loadTimeoutTask);
        mainHandler.postDelayed(loadTimeoutTask, LOAD_TIMEOUT_MS);
    }

    private void cancelLoadTimeout() {
        mainHandler.removeCallbacks(loadTimeoutTask);
    }

    private void onLoadTimedOut() {
        if (!firstPageLoaded && !isFinishing() && !isDestroyed()) {
            showError(getString(R.string.error_body_default));
        }
        swipeRefresh.setRefreshing(false);
    }

    private boolean hasNetwork() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return true;
            Network active = cm.getActiveNetwork();
            if (active == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Throwable ex) {
            return true;
        }
    }

    private void launchExternalUrl(@NonNull Uri uri) {
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
        if ("http".equals(scheme) || "https".equals(scheme)) {
            try {
                CustomTabsIntent customTabs = new CustomTabsIntent.Builder()
                        .setShowTitle(true)
                        .build();
                customTabs.launchUrl(this, uri);
                return;
            } catch (Throwable ignored) {
                // Fall back to standard ACTION_VIEW below
            }
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException ex) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show();
        }
    }

    private void launchFileChooserIntent(@Nullable WebChromeClient.FileChooserParams params, boolean includeCamera) {
        boolean acceptsImages = acceptsImages(params);
        boolean allowMultiple = params != null && params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE;

        Intent contentIntent = new Intent(Intent.ACTION_GET_CONTENT);
        contentIntent.addCategory(Intent.CATEGORY_OPENABLE);
        if (acceptsImages) {
            contentIntent.setType("image/*");
            contentIntent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/jpeg", "image/png", "image/webp"});
        } else {
            String[] acceptTypes = params != null ? params.getAcceptTypes() : null;
            if (acceptTypes != null && acceptTypes.length == 1 && !TextUtils.isEmpty(acceptTypes[0])) {
                String single = acceptTypes[0].trim();
                if (single.equals(".csv") || single.contains("csv")) {
                    contentIntent.setType("*/*");
                    contentIntent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"text/csv", "text/comma-separated-values", "application/vnd.ms-excel", "text/plain"});
                } else {
                    contentIntent.setType(single.contains("/") ? single : "*/*");
                }
            } else {
                contentIntent.setType("*/*");
            }
        }
        if (allowMultiple) {
            contentIntent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        }

        List<Intent> extraIntents = new ArrayList<>();
        pendingCameraUri = null;
        if (acceptsImages && includeCamera) {
            Intent camIntent = createCameraIntent();
            if (camIntent != null) {
                extraIntents.add(camIntent);
            }
        }

        Intent chooser = Intent.createChooser(contentIntent, getString(R.string.chooser_title));
        if (!extraIntents.isEmpty()) {
            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extraIntents.toArray(new Intent[0]));
        }

        try {
            fileChooserLauncher.launch(chooser);
        } catch (ActivityNotFoundException | SecurityException ex) {
            cancelPendingFileCallback();
            Toast.makeText(this, R.string.camera_unavailable, Toast.LENGTH_SHORT).show();
        }
    }

    @Nullable
    private Intent createCameraIntent() {
        Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        if (cam.resolveActivity(getPackageManager()) == null) {
            return null;
        }
        try {
            File dir = new File(getCacheDir(), "camera");
            if (!dir.exists() && !dir.mkdirs()) {
                return null;
            }
            String stamp = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date());
            File photoFile = File.createTempFile("crop_" + stamp + "_", ".jpg", dir);
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", photoFile);
            pendingCameraUri = uri;
            cam.putExtra(MediaStore.EXTRA_OUTPUT, uri);
            cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            return cam;
        } catch (IOException | IllegalArgumentException ex) {
            pendingCameraUri = null;
            return null;
        }
    }

    private boolean acceptsImages(@Nullable WebChromeClient.FileChooserParams params) {
        if (params == null) return true;
        String[] types = params.getAcceptTypes();
        if (types == null || types.length == 0) return true;
        boolean hasAny = false;
        for (String t : types) {
            if (t == null || t.trim().isEmpty()) continue;
            hasAny = true;
            String lower = t.toLowerCase(Locale.ROOT);
            if (lower.contains("image") || lower.endsWith(".jpg") || lower.endsWith(".jpeg")
                    || lower.endsWith(".png") || lower.endsWith(".webp")) {
                return true;
            }
        }
        return !hasAny;
    }

    @Nullable
    private Uri[] extractSelectedUris(int resultCode, @Nullable Intent data, @Nullable Uri cameraUri) {
        if (resultCode != Activity.RESULT_OK) {
            return null;
        }
        List<Uri> out = new ArrayList<>();
        if (data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                for (int i = 0; i < clip.getItemCount(); i++) {
                    Uri u = clip.getItemAt(i).getUri();
                    if (u != null) out.add(u);
                }
            } else if (data.getData() != null) {
                out.add(data.getData());
            }
        }
        if (out.isEmpty() && cameraUri != null) {
            if (hasContent(cameraUri)) {
                out.add(cameraUri);
            }
        }
        return out.isEmpty() ? null : out.toArray(new Uri[0]);
    }

    private boolean hasContent(@NonNull Uri uri) {
        try {
            android.content.res.AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(uri, "r");
            if (afd == null) return false;
            long len = afd.getLength();
            afd.close();
            return len > 0 || len == android.content.res.AssetFileDescriptor.UNKNOWN_LENGTH;
        } catch (Throwable ex) {
            return false;
        }
    }

    private void cancelPendingFileCallback() {
        if (pendingFileCallback != null) {
            try {
                pendingFileCallback.onReceiveValue(null);
            } catch (Throwable ignored) {
                // Ignore if already dead
            }
            pendingFileCallback = null;
        }
        pendingFileParams = null;
        pendingCameraUri = null;
    }

    private void cleanupOldTempPhotos() {
        try {
            File dir = new File(getCacheDir(), "camera");
            File[] files = dir.listFiles();
            if (files == null) return;
            long cutoff = System.currentTimeMillis() - 3_600_000L;
            for (File f : files) {
                if (f.lastModified() < cutoff) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
        } catch (Throwable ignored) {
            // Non-fatal cleanup
        }
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        if (pendingCameraUri != null) {
            outState.putString(STATE_CAMERA_URI, pendingCameraUri.toString());
        }
        if (!TextUtils.isEmpty(lastAttemptedUrl)) {
            outState.putString(STATE_CURRENT_URL, lastAttemptedUrl);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.resumeTimers();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        try {
            CookieManager.getInstance().flush();
        } catch (Throwable ignored) {
            // Ignore flush issues
        }
        if (webView != null) {
            webView.onPause();
        }
    }

    @Override
    protected void onDestroy() {
        cancelLoadTimeout();
        cancelPendingFileCallback();
        if (pendingGeoCallback != null) {
            try {
                if (pendingGeoOrigin != null) {
                    pendingGeoCallback.invoke(pendingGeoOrigin, false, false);
                }
            } catch (Throwable ignored) {
                // Ignore
            }
            pendingGeoCallback = null;
            pendingGeoOrigin = null;
        }
        destroyWebViewOnly();
        super.onDestroy();
    }

    private void destroyWebViewOnly() {
        WebView wv = webView;
        webView = null;
        if (wv == null) return;
        try {
            wv.stopLoading();
            wv.setWebChromeClient(null);
            wv.setWebViewClient(new WebViewClient());
            wv.setDownloadListener(null);
            if (wv.getParent() instanceof ViewGroup) {
                ((ViewGroup) wv.getParent()).removeView(wv);
            }
            wv.clearHistory();
            wv.removeAllViews();
            wv.destroy();
        } catch (Throwable ignored) {
            // Never crash on teardown
        }
    }

    private final class VignanWebViewClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(@NonNull WebView view, @NonNull WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null) return true;
            String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
            if ("about".equals(scheme) || "data".equals(scheme) || "blob".equals(scheme)) {
                return false;
            }
            if ("http".equals(scheme) || "https".equals(scheme)) {
                if (ServerPrefs.isSameOrigin(baseUrl, uri)) {
                    // Google OAuth blocks embedded WebViews; open OAuth flow in Chrome Custom Tabs
                    String path = uri.getPath();
                    if (path != null && path.startsWith("/api/google/login")) {
                        launchExternalUrl(uri);
                        return true;
                    }
                    return false;
                }
                launchExternalUrl(uri);
                return true;
            }
            launchExternalUrl(uri);
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            mainFrameFailed = false;
            if (!TextUtils.isEmpty(url) && !"about:blank".equals(url)) {
                lastAttemptedUrl = url;
            }
            progressBar.setVisibility(View.VISIBLE);
            progressBar.setProgress(12);
            scheduleLoadTimeout();
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            cancelLoadTimeout();
            swipeRefresh.setRefreshing(false);
            progressBar.setVisibility(View.GONE);
            if (!mainFrameFailed && !"about:blank".equals(url)) {
                firstPageLoaded = true;
                hideSplashSmoothly();
                hideError();
                try {
                    CookieManager.getInstance().flush();
                } catch (Throwable ignored) {
                    // Ignore
                }
            }
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request != null && request.isForMainFrame()) {
                mainFrameFailed = true;
                showError(getString(R.string.error_body_default));
            }
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
            if (request != null && request.isForMainFrame() && errorResponse != null) {
                int code = errorResponse.getStatusCode();
                if (code == 502 || code == 503 || code == 504) {
                    mainFrameFailed = true;
                    showError(getString(R.string.error_body_default));
                }
            }
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            // Never blindly proceed on untrusted certificates
            handler.cancel();
            mainFrameFailed = true;
            showError(getString(R.string.error_body_ssl));
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // Recover cleanly instead of crashing the app when Android kills renderer
            destroyWebViewOnly();
            createAndAttachWebView();
            showError(getString(R.string.error_body_renderer));
            return true;
        }
    }

    private final class VignanWebChromeClient extends WebChromeClient {
        @Override
        public void onProgressChanged(WebView view, int newProgress) {
            progressBar.setProgress(Math.max(5, newProgress));
            if (newProgress >= 100) {
                progressBar.setVisibility(View.GONE);
                if (!mainFrameFailed && !isShowingError) {
                    hideSplashSmoothly();
                }
            }
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
            cancelPendingFileCallback();
            pendingFileCallback = filePathCallback;
            pendingFileParams = fileChooserParams;

            if (acceptsImages(fileChooserParams)
                    && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                    != PackageManager.PERMISSION_GRANTED) {
                try {
                    cameraPermissionLauncher.launch(Manifest.permission.CAMERA);
                } catch (Throwable ex) {
                    launchFileChooserIntent(fileChooserParams, false);
                }
                return true;
            }
            launchFileChooserIntent(fileChooserParams, true);
            return true;
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            if (origin == null || !ServerPrefs.isSameOrigin(baseUrl, Uri.parse(origin))) {
                callback.invoke(origin, false, false);
                return;
            }
            boolean fine = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_FINE_LOCATION)
                    == PackageManager.PERMISSION_GRANTED;
            boolean coarse = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_COARSE_LOCATION)
                    == PackageManager.PERMISSION_GRANTED;
            if (fine || coarse) {
                callback.invoke(origin, true, false);
                return;
            }
            pendingGeoOrigin = origin;
            pendingGeoCallback = callback;
            try {
                locationPermissionLauncher.launch(new String[]{
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                });
            } catch (Throwable ex) {
                pendingGeoCallback = null;
                pendingGeoOrigin = null;
                callback.invoke(origin, false, false);
            }
        }

        @Override
        public void onPermissionRequest(PermissionRequest request) {
            if (request == null) return;
            Uri origin = request.getOrigin();
            if (origin == null || !ServerPrefs.isSameOrigin(baseUrl, origin)) {
                request.deny();
                return;
            }
            request.deny();
        }
    }

    private final class SafeDownloadListener implements DownloadListener {
        @Override
        public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long contentLength) {
            if (TextUtils.isEmpty(url)) return;
            String lower = url.toLowerCase(Locale.ROOT);
            if (!lower.startsWith("http://") && !lower.startsWith("https://")) {
                Toast.makeText(MainActivity.this, R.string.download_failed, Toast.LENGTH_SHORT).show();
                return;
            }
            try {
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                String safeMime = !TextUtils.isEmpty(mimeType) ? mimeType : "application/octet-stream";
                req.setMimeType(safeMime);
                String cookies = CookieManager.getInstance().getCookie(url);
                if (!TextUtils.isEmpty(cookies)) {
                    req.addRequestHeader("Cookie", cookies);
                }
                if (!TextUtils.isEmpty(userAgent)) {
                    req.addRequestHeader("User-Agent", userAgent);
                }
                String fileName = URLUtil.guessFileName(url, contentDisposition, safeMime);
                req.setTitle(fileName);
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);

                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm != null) {
                    dm.enqueue(req);
                    Toast.makeText(MainActivity.this, R.string.download_started, Toast.LENGTH_SHORT).show();
                } else {
                    launchExternalUrl(Uri.parse(url));
                }
            } catch (Throwable ex) {
                try {
                    launchExternalUrl(Uri.parse(url));
                } catch (Throwable ignored) {
                    Toast.makeText(MainActivity.this, R.string.download_failed, Toast.LENGTH_SHORT).show();
                }
            }
        }
    }
}
