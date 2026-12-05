package com.sirmahdi.tapseda_player

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Forwards notification/headset/widget buttons into the WebView player.
 *
 * A foreground service keeps the process (and therefore the player) alive while
 * the app is backgrounded, so these commands work without opening the UI. If the
 * process was killed there is no player to control yet: the command is carried
 * into MainActivity, which replays it once the React player has mounted.
 */
class MediaActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context?, intent: Intent?) {
    val action = intent?.action ?: return
    val positionMs = intent.getLongExtra("position_ms", -1L)

    if (MediaSessionBridge.active != null) {
      MediaSessionBridge.command(action, positionMs)
      return
    }

    val appContext = context ?: return
    val launch = Intent(appContext, MainActivity::class.java).apply {
      this.action = action
      putExtra("position_ms", positionMs)
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_SINGLE_TOP or
          Intent.FLAG_ACTIVITY_CLEAR_TOP
      )
    }
    try {
      appContext.startActivity(launch)
    } catch (_: Throwable) {
      // A background activity start can still be refused on some ROMs; the
      // alternative would be silently losing the tap anyway.
    }
  }
}
