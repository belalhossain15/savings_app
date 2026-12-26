package com.belalhossain.rollsave;

import android.annotation.SuppressLint;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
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

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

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
    }
}
