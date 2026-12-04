package com.sirmahdi.tapseda_player

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  private var playerWebView: WebView? = null
  private var mediaSession: MediaSessionBridge? = null
  private var pendingWidgetPlay = false

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    // Android 15+ forces edge-to-edge. Inset the webview so the header never sits
    // under the status bar and the tab bar clears the gesture navigation area.
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      insets
    }

    requestNotificationPermission()
    if (intent?.action == MediaSessionBridge.WIDGET_PLAY) pendingWidgetPlay = true
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    playerWebView = webView
    webView.addJavascriptInterface(NativePlayerBridge(), "SirWNative")
    mediaSession = MediaSessionBridge(this, webView)
    if (pendingWidgetPlay) {
      pendingWidgetPlay = false
      webView.post { webView.evaluateJavascript("window.__sirwMedia && window.__sirwMedia.toggle()", null) }
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    if (intent.action == MediaSessionBridge.WIDGET_PLAY) {
      val webView = playerWebView
      if (webView != null) {
        webView.post { webView.evaluateJavascript("window.__sirwMedia && window.__sirwMedia.toggle()", null) }
      } else {
        pendingWidgetPlay = true
      }
    }
  }

  override fun onDestroy() {
    mediaSession?.release()
    mediaSession = null
    playerWebView = null
    super.onDestroy()
  }

  private fun requestNotificationPermission() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
    if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return
    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 7401)
  }

  /** Exposed to JavaScript as `window.SirWNative`. */
  private inner class NativePlayerBridge {
    @JavascriptInterface
    fun update(payload: String) {
      runOnUiThread { mediaSession?.update(payload) }
    }

    @JavascriptInterface
    fun clear() {
      runOnUiThread { mediaSession?.release() }
    }
  }
}
