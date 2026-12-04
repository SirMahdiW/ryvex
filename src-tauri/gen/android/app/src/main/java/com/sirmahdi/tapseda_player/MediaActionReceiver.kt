package com.sirmahdi.tapseda_player

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Forwards notification/headset-style buttons into the WebView player. */
class MediaActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context?, intent: Intent?) {
    MediaSessionBridge.command(intent?.action ?: return)
  }
}
