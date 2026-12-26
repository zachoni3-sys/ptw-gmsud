package dz.gmsud.ptw;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private static final int FILE_CHOOSER_REQUEST = 1001;
    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        setContentView(webView);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowContentAccess(true);
        ws.setAllowFileAccessFromFileURLs(true);
        ws.setAllowUniversalAccessFromFileURLs(true);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);
        ws.setSupportZoom(true);
        ws.setBuiltInZoomControls(true);
        ws.setDisplayZoomControls(false);
        ws.setUseWideViewPort(true);
        ws.setLoadWithOverviewMode(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                        return true;
                    } catch (Exception ignored) {}
                }
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton("حسناً", (d, w) -> result.confirm())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton("نعم", (d, w) -> result.confirm())
                        .setNegativeButton("إلغاء", (d, w) -> result.cancel())
                        .setOnCancelListener(d -> result.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                } catch (ActivityNotFoundException e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "لا يوجد مدير ملفات متوفر", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }
        });

        webView.addJavascriptInterface(new AndroidBridge(this), "AndroidBridge");
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST && filePathCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        webView.evaluateJavascript(
            "(function(){ return (window.PTW_HANDLE_BACK && window.PTW_HANDLE_BACK()) ? '1' : '0'; })()",
            value -> {
                if ("\"1\"".equals(value) || "1".equals(value)) {
                    return;
                }
                MainActivity.super.onBackPressed();
            }
        );
    }

    private class AndroidBridge {
        private final Context ctx;

        AndroidBridge(Context ctx) {
            this.ctx = ctx;
        }

        @JavascriptInterface
        public void saveFile(final String base64Data, final String rawFileName, final String mimeType) {
            final String fileName = new File(rawFileName).getName().replaceAll("[^a-zA-Z0-9._-]", "_");
            final String safeMime = (mimeType != null && !mimeType.isEmpty())
                    ? mimeType
                    : "application/octet-stream";
            runOnUiThread(() -> {
                try {
                    byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);

                    // 1) Save copy to Downloads/ for permanent access
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                        cv.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                        cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                        ContentResolver cr = ctx.getContentResolver();
                        Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                        if (uri != null) {
                            try (OutputStream out = cr.openOutputStream(uri)) {
                                if (out != null) out.write(bytes);
                            }
                        }
                    } else {
                        File dl = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                        if (!dl.exists()) dl.mkdirs();
                        try (FileOutputStream out = new FileOutputStream(new File(dl, fileName))) {
                            out.write(bytes);
                        }
                    }

                    // 2) Save copy to cache/exports/ and open with Word / WPS / Share dialog
                    File exportDir = new File(ctx.getCacheDir(), "exports");
                    if (!exportDir.exists()) exportDir.mkdirs();
                    File exportFile = new File(exportDir, fileName);
                    try (FileOutputStream out = new FileOutputStream(exportFile)) {
                        out.write(bytes);
                    }

                    Uri shareUri = Uri.parse("content://" + DocFileProvider.AUTHORITY + "/" + fileName);
                    Toast.makeText(ctx, "تم الحفظ في التنزيلات: " + fileName, Toast.LENGTH_LONG).show();

                    if (fileName.endsWith(".docx")) {
                        new AlertDialog.Builder(MainActivity.this)
                                .setTitle("ملف Word جاهز")
                                .setMessage("تم حفظ الملف في مجلد التنزيلات (Downloads):\n" + fileName)
                                .setPositiveButton("فتح في Word / تطبيق", (d, w) -> {
                                    Intent view = new Intent(Intent.ACTION_VIEW);
                                    view.setDataAndType(shareUri, safeMime);
                                    view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                                    try {
                                        startActivity(Intent.createChooser(view, "فتح ملف Word باستخدام..."));
                                    } catch (Exception ex) {
                                        Toast.makeText(ctx, "ثبّت Microsoft Word أو WPS لفتح الملف", Toast.LENGTH_LONG).show();
                                    }
                                })
                                .setNeutralButton("مشاركة", (d, w) -> {
                                    Intent share = new Intent(Intent.ACTION_SEND);
                                    share.setType(safeMime);
                                    share.putExtra(Intent.EXTRA_STREAM, shareUri);
                                    share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                                    startActivity(Intent.createChooser(share, "مشاركة ملف Word"));
                                })
                                .setNegativeButton("إغلاق", null)
                                .show();
                    }
                } catch (Exception e) {
                    Toast.makeText(ctx, "خطأ في حفظ الملف: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void printPage(final String jobName) {
            runOnUiThread(() -> {
                try {
                    PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(
                            jobName != null ? jobName : "PERMIS_DE_TRAVAIL"
                    );
                    PrintAttributes attrs = new PrintAttributes.Builder()
                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                            .build();
                    pm.print(jobName != null ? jobName : "PERMIS_DE_TRAVAIL", adapter, attrs);
                } catch (Exception e) {
                    Toast.makeText(ctx, "تعذر تشغيل الطباعة: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
