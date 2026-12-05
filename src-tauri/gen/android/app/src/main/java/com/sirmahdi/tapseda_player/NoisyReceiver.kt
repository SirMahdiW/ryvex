package com.sirmahdi.tapseda_player

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioManager

/**
 * Bluetooth/headphones unplugged: Android sends AUDIO_BECOMING_NOISY and every
 * media app is expected to pause instead of blasting sound from the speaker.
 */
class NoisyReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context?, intent: Intent?) {
    if (intent?.action != AudioManager.ACTION_AUDIO_BECOMING_NOISY) return
    MediaSessionBridge.active?.evalJs("window.__sirwMedia && window.__sirwMedia.pause()")
  }
}
