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
  private var pendingWidgetAction: String? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    // Rebuild any existing home-screen widget with the current layouts and the
    // last known track, so an app update never leaves an old widget behind.
    SirWWidgetProvider.refresh(this)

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
    val launchAction = intent?.action
    val launchPosition = intent?.getLongExtra("position_ms", -1L) ?: -1L
    if (launchAction != null && MediaSessionBridge.jsFor(launchAction) != null) {
      // Cold start from a widget transport button: the WebView mounts later, so
      // hold the command until the player is ready. Seek keeps its position.
      MediaSessionBridge.queuePendingCommand(launchAction, launchPosition)
    }
    when (launchAction) {
      MediaSessionBridge.WIDGET_PLAY -> pendingWidgetPlay = true
      MediaSessionBridge.WIDGET_OPEN -> pendingWidgetAction = MediaSessionBridge.WIDGET_OPEN
      MediaSessionBridge.WIDGET_LYRICS -> pendingWidgetAction = MediaSessionBridge.WIDGET_LYRICS
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    playerWebView = webView
    webView.addJavascriptInterface(NativePlayerBridge(), "SirWNative")
    mediaSession = MediaSessionBridge(this, webView)

    // A home-screen tap that cold-started the app arrives before React has
    // mounted, so replay it only after `window.__sirwMedia` exists.
    val queued = MediaSessionBridge.consumePendingCommand()
    if (queued != null) {
      MediaSessionBridge.jsFor(queued.first, queued.second)?.let { runJsWhenReady(webView, it) }
    }
    if (pendingWidgetPlay) {
      pendingWidgetPlay = false
      runJsWhenReady(webView, "window.__sirwMedia && window.__sirwMedia.toggle()")
    }
    if (pendingWidgetAction == MediaSessionBridge.WIDGET_OPEN) {
      pendingWidgetAction = null
      runJsWhenReady(webView, "window.__sirwMedia && window.__sirwMedia.openNowPlaying()")
    } else if (pendingWidgetAction == MediaSessionBridge.WIDGET_LYRICS) {
      pendingWidgetAction = null
      runJsWhenReady(webView, "window.__sirwMedia && window.__sirwMedia.openLyrics()")
    }
  }

  /** Polls for the React player (about 10s max) before injecting [js]. */
  private fun runJsWhenReady(webView: WebView, js: String, attempt: Int = 0) {
    webView.evaluateJavascript("!!(window.__sirwMedia)") { ready ->
      if (ready == "true") {
        webView.evaluateJavascript(js, null)
      } else if (attempt < 40) {
        webView.postDelayed({ runJsWhenReady(webView, js, attempt + 1) }, 250)
      }
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    val queued = MediaSessionBridge.consumePendingCommand()
    if (queued != null) {
      val webView = playerWebView
      val js = MediaSessionBridge.jsFor(queued.first, queued.second)
      if (webView != null && js != null) runJsWhenReady(webView, js)
    }
    when (intent.action) {
      MediaSessionBridge.WIDGET_PLAY -> {
        val webView = playerWebView
        if (webView != null) {
          runJsWhenReady(webView, "window.__sirwMedia && window.__sirwMedia.toggle()")
        } else {
          pendingWidgetPlay = true
        }
      }
      MediaSessionBridge.WIDGET_OPEN -> {
        val webView = playerWebView
        if (webView != null) {
          runJsWhenReady(webView, "window.__sirwMedia && window.__sirwMedia.openNowPlaying()")
        } else {
          pendingWidgetAction = MediaSessionBridge.WIDGET_OPEN
        }
      }
      MediaSessionBridge.WIDGET_LYRICS -> {
        val webView = playerWebView
        if (webView != null) {
          runJsWhenReady(webView, "window.__sirwMedia && window.__sirwMedia.openLyrics()")
        } else {
          pendingWidgetAction = MediaSessionBridge.WIDGET_LYRICS
        }
      }
      else -> {
        // Transport buttons open the activity directly, so a play/next tap
        // arrives here instead of as a broadcast.
        val action = intent.action ?: return
        val js = MediaSessionBridge.jsFor(action, intent.getLongExtra("position_ms", -1L)) ?: return
        val webView = playerWebView
        if (webView != null) {
          runJsWhenReady(webView, js)
        } else {
          MediaSessionBridge.queuePendingCommand(action)
        }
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

    /** Repaints the home-screen widget immediately after a theme switch. */
    @JavascriptInterface
    fun setTheme(theme: String) {
      runOnUiThread { SirWWidgetProvider.pushTheme(this@MainActivity, theme) }
    }

    @JavascriptInterface
    fun clear() {
      runOnUiThread { mediaSession?.clear() }
    }
  }
}
