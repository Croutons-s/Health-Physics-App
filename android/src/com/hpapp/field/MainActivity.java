package com.hpapp.field;
import android.app.Activity;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import java.io.*;
import java.util.*;

/** Shows the bundled web app. Pages and documents come from the APK. Only the update check (Net) uses the network. */
public class MainActivity extends Activity {
  static final String HOST = "app.local";
  private WebView web;
  private static long lastLoss = -60000;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    web = new WebView(this);
    bars((getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        String path = r.getUrl().getPath();
        if (HOST.equals(r.getUrl().getHost()) && path != null) {
          if (path.equals("/net")) {
            try { return new WebResourceResponse("text/plain", "utf-8", 200, "OK", new HashMap<String, String>(), new ByteArrayInputStream(Net.get(r.getUrl().getQueryParameter("u")))); }
            catch (Exception e) { return new WebResourceResponse("text/plain", "utf-8", 502, "No connection", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0])); }
          }
          if (path.equals("/")) path = "/index.html";
          try { return new WebResourceResponse(type(path), path.matches(".*\\.(html|css|js|mjs|json|txt)") ? "utf-8" : null, 200, "OK", new HashMap<String, String>(), getAssets().open(path.substring(1))); }
          catch (IOException e) { /* answered as 404 below */ }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
      }
      @Override public void onPageFinished(WebView v, String url) { matchBars(); }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        // Android can kill the page to free memory: reopen it, but give up if it dies again straight away.
        long now = android.os.SystemClock.elapsedRealtime();
        if (now - lastLoss > 15000) { lastLoss = now; recreate(); } else finish();
        return true;
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (HOST.equals(r.getUrl().getHost())) return false;
        // ACTION_DIAL only fills in the number. The user still presses Call, so no phone permission is needed.
        String how = r.getUrl().getScheme(); how = "https".equals(how) ? android.content.Intent.ACTION_VIEW : "tel".equals(how) ? android.content.Intent.ACTION_DIAL : "mailto".equals(how) ? android.content.Intent.ACTION_SENDTO : null;
        if (r.hasGesture() && how != null)
          try { startActivity(new android.content.Intent(how, r.getUrl())); } catch (android.content.ActivityNotFoundException e) { /* no app for it, such as a tablet without a dialer */ }
        return true;
      }
    });
    setContentView(web);
    if (state == null || web.restoreState(state) == null) web.loadUrl("https://" + HOST + "/index.html");
  }
  /** Colours the system bars like the page behind them (--top and --bg2 in app.css), so the app reads as one surface. */
  private void bars(boolean dark) {
    int top = dark ? 0xFF0D1513 : 0xFFEEF4F1, bottom = dark ? 0xFF0A100F : 0xFFE3ECEA, light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
    getWindow().setStatusBarColor(top); getWindow().setNavigationBarColor(bottom); web.setBackgroundColor(top);
    getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : light);
  }
  /** Asks the page which theme it shows, because an older WebView can stay light while the phone is dark. */
  private void matchBars() { web.evaluateJavascript("matchMedia('(prefers-color-scheme:dark)').matches", r -> bars("true".equals(r))); }
  @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); web.postDelayed(this::matchBars, 300); }
  static String type(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith("js")) return "text/javascript";
    if (p.endsWith(".json")) return "application/json";
    if (p.endsWith(".pdf")) return "application/pdf";
    if (p.endsWith(".png")) return "image/png";
    if (p.endsWith(".svg")) return "image/svg+xml";
    if (p.endsWith(".webmanifest")) return "application/manifest+json";
    if (p.endsWith(".gif")) return "image/gif";
    if (p.endsWith(".jpg")) return "image/jpeg";
    return "application/octet-stream";
  }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
  /** Back closes the menu first, if it is open. */
  @Override public void onBackPressed() { web.evaluateJavascript("!!(window.closeMenu&&closeMenu())", r -> { if ("true".equals(r)) return; if (web.canGoBack()) web.goBack(); else finish(); }); }
  @Override protected void onDestroy() { if (web.getParent() != null) ((android.view.ViewGroup) web.getParent()).removeView(web); web.destroy(); super.onDestroy(); }
}
