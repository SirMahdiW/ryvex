package com.sirmahdi.tapseda_player

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Forwards notification/headset/widget buttons into the WebView player.
 *
 * A foreground service keeps the process (and therefore the player) alive while
 * the app is backgrounded, so these commands work without opening the UI. If the
 * player is gone there is nothing to control, and the receiver deliberately
 * stays silent instead of launching the activity.
 */
class MediaActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context?, intent: Intent?) {
    val action = intent?.action ?: return
    val positionMs = intent.getLongExtra("position_ms", -1L)
    if (MediaSessionBridge.active == null) return
    MediaSessionBridge.command(action, positionMs)
  }
}
