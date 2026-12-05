package com.sirmahdi.tapseda_player

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Forwards notification/headset/widget buttons into the WebView player. */
class MediaActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context?, intent: Intent?) {
    val action = intent?.action ?: return
    val positionMs = intent.getLongExtra("position_ms", -1L)

    // The WebView (and its player) only exists while the app process is alive.
    // A tap on a home-screen widget can start the process, so remember what the
    // listener asked for, open the app, and let it replay the command once the
    // player is ready instead of silently doing nothing.
    if (MediaSessionBridge.active == null) {
      MediaSessionBridge.queuePendingCommand(action, positionMs)
      val ctx = context ?: return
      val launch = Intent(ctx, MainActivity::class.java).apply {
        this.action = MediaSessionBridge.WIDGET_OPEN
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
      }
      try {
        ctx.startActivity(launch)
      } catch (_: Throwable) {
        // Background activity launch blocked (Android 10+). The pending command
        // still runs the next time the listener opens the app.
      }
      return
    }

    MediaSessionBridge.command(action, positionMs)
  }
}
