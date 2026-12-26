package com.belalhossain.rollsave;

import android.annotation.SuppressLint;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * Full-screen WebView that serves the exported RollSave site from the APK's
 * assets over a local HTTPS origin. Data stays in this app's WebView storage.
 */
public class MainActivity extends AppCompatActivity {
    private static final String APP_ORIGIN = "https://appassets.androidplatform.net";

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private ActivityResultLauncher<Intent> fileChooserLauncher;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        final int background = ContextCompat.getColor(this, R.color.window_bg);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(background);

        // Debug builds allow inspecting the WebView with Chrome DevTools; release builds stay locked down.
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        webView = new WebView(this);
        webView.setBackgroundColor(background);
        root.addView(
                webView,
                new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT));

        // Keep content clear of the status bar, navigation bar and keyboard.
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            return windowInsets;
        });
        setContentView(root);

        // File picker for "Import backup" (<input type="file"> inside the WebView).
        fileChooserLauncher = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(),
                result -> {
                    if (filePathCallback == null) {
                        return;
                    }
                    Uri[] files =
                            WebChromeClient.FileChooserParams.parseResult(
                                    result.getResultCode(), result.getData());
                    filePathCallback.onReceiveValue(files);
                    filePathCallback = null;
                });

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(true);

        // Serve the exported site (with trailing-slash folders) straight from assets.
        final WebViewAssetLoader.AssetsPathHandler assetsPathHandler =
                new WebViewAssetLoader.AssetsPathHandler(this);
        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/", path -> {
                    String clean = path;
                    while (clean.startsWith("/")) {
                        clean = clean.substring(1);
                    }
                    if (clean.isEmpty() || clean.endsWith("/")) {
                        clean = clean + "index.html";
                    }
                    // AssetManager cannot open "!" in paths; the build script renames it to "_".
                    clean = clean.replace('!', '_');
                    return assetsPathHandler.handle(clean);
                })
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                String origin = url.getScheme() + "://" + url.getHost();
                return !APP_ORIGIN.equals(origin);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    fileChooserLauncher.launch(params.createIntent());
                } catch (Exception exception) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }
        });

        // Lets "Download CSV/JSON" in Settings save files into the phone's Downloads.
        webView.addJavascriptInterface(new DownloadBridge(), "RollSaveAndroid");

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView != null && webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });

        boolean restored = savedInstanceState != null
                && webView.restoreState(savedInstanceState) != null;
        if (!restored) {
            webView.loadUrl(APP_ORIGIN + "/");
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("RollSaveAndroid");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    /** Receives export files from the web app as base64 and writes them to Downloads. */
    private final class DownloadBridge {
        @JavascriptInterface
        public void saveFile(String filename, String mimeType, String base64Content) {
            String safeName = (filename == null || filename.isEmpty())
                    ? "rollsave-export"
                    : filename.replaceAll("[\\\\/:*?\"<>|]", "_");
            String message;
            try {
                byte[] bytes = Base64.decode(base64Content, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                    values.put(
                            MediaStore.Downloads.RELATIVE_PATH,
                            Environment.DIRECTORY_DOWNLOADS + "/RollSave");
                    ContentResolver resolver = getContentResolver();
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) {
                        throw new IllegalStateException("Could not create the file");
                    }
                    try (OutputStream out = resolver.openOutputStream(uri)) {
                        if (out == null) {
                            throw new IllegalStateException("Could not open the file");
                        }
                        out.write(bytes);
                    }
                    message = "Saved to Downloads/RollSave/" + safeName;
                } else {
                    File dir = new File(
                            getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "RollSave");
                    if (!dir.exists() && !dir.mkdirs()) {
                        throw new IllegalStateException("Could not create the folder");
                    }
                    File file = new File(dir, safeName);
                    try (FileOutputStream out = new FileOutputStream(file)) {
                        out.write(bytes);
                    }
                    message = "Saved to " + file.getAbsolutePath();
                }
            } catch (Exception exception) {
                message = "Could not save the file: " + exception.getMessage();
            }
            final String toastMessage = message;
            runOnUiThread(() ->
                    Toast.makeText(MainActivity.this, toastMessage, Toast.LENGTH_LONG).show());
        }

        /** Friendly phone name shown on the laptop after a sync. */
        @JavascriptInterface
        public String getDeviceName() {
            String manufacturer = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.trim();
            String model = Build.MODEL == null ? "" : Build.MODEL.trim();
            String name;
            if (model.toLowerCase(Locale.ROOT).startsWith(manufacturer.toLowerCase(Locale.ROOT))) {
                name = model;
            } else {
                name = (manufacturer + " " + model).trim();
            }
            return name.isEmpty() ? "Android phone" : name;
        }

        /**
         * POSTs a JSON sync request to the RollSave laptop app on the local Wi-Fi.
         * The page itself is served from https://appassets.androidplatform.net, so
         * this native call is what allows plain http:// LAN sync without mixed-content
         * blocking. The result is delivered asynchronously to
         * window.__rollsaveAndroidSyncCallback(callbackId, jsonString).
         */
        @JavascriptInterface
        public void syncRequest(final String url, final String bodyJson, final String callbackId) {
            if (callbackId == null || callbackId.isEmpty()) {
                return;
            }
            new Thread(() -> {
                String result = performSyncRequest(url, bodyJson);
                final String js = "window.__rollsaveAndroidSyncCallback && window.__rollsaveAndroidSyncCallback("
                        + JSONObject.quote(callbackId) + "," + JSONObject.quote(result) + ");";
                runOnUiThread(() -> {
                    WebView current = webView;
                    if (current != null) {
                        current.evaluateJavascript(js, null);
                    }
                });
            }, "rollsave-sync").start();
        }
    }

    /** Blocking HTTP POST used by the sync bridge; returns a small JSON envelope. */
    private static String performSyncRequest(String url, String bodyJson) {
        HttpURLConnection connection = null;
        try {
            if (url == null) {
                throw new IllegalArgumentException("Missing address");
            }
            URL parsed = new URL(url);
            String protocol = parsed.getProtocol();
            if (!"http".equals(protocol) && !"https".equals(protocol)) {
                throw new IllegalArgumentException("Unsupported address");
            }
            byte[] payload = (bodyJson == null ? "{}" : bodyJson).getBytes(StandardCharsets.UTF_8);
            connection = (HttpURLConnection) parsed.openConnection();
            connection.setRequestMethod("POST");
            connection.setConnectTimeout(6000);
            connection.setReadTimeout(20000);
            connection.setDoOutput(true);
            connection.setUseCaches(false);
            connection.setFixedLengthStreamingMode(payload.length);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            connection.setRequestProperty("Accept", "application/json");
            try (OutputStream out = connection.getOutputStream()) {
                out.write(payload);
            }
            int status = connection.getResponseCode();
            InputStream stream = (status >= 200 && status < 300)
                    ? connection.getInputStream()
                    : connection.getErrorStream();
            String body = readStream(stream);
            JSONObject envelope = new JSONObject();
            envelope.put("ok", true);
            envelope.put("status", status);
            envelope.put("body", body);
            return envelope.toString();
        } catch (Exception exception) {
            try {
                JSONObject envelope = new JSONObject();
                envelope.put("ok", false);
                envelope.put("error", exception.getClass().getSimpleName());
                return envelope.toString();
            } catch (Exception ignored) {
                return "{\"ok\":false}";
            }
        } finally {
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    private static String readStream(InputStream stream) throws IOException {
        if (stream == null) {
            return "";
        }
        try (InputStream input = stream) {
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int count;
            int total = 0;
            while ((count = input.read(chunk)) != -1) {
                total += count;
                if (total > 32 * 1024 * 1024) {
                    throw new IOException("Response too large");
                }
                buffer.write(chunk, 0, count);
            }
            return new String(buffer.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
