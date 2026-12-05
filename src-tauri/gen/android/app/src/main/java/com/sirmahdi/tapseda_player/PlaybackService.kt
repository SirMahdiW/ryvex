package com.sirmahdi.tapseda_player

import android.app.Notification
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.content.ContextCompat

/**
 * Keeps the WebView player process alive while the app sits in the background.
 * Without a foreground service MIUI freezes or kills the process a few minutes
 * after the screen goes off, and every home-screen widget button silently dies.
 *
 * The service owns no player state: it only holds the same MediaStyle
 * notification the media session already publishes, so playback and the widget
 * keep working without opening the app.
 */
class PlaybackService : Service() {

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val notification = intent?.getParcelableExtra(EXTRA_NOTIFICATION, Notification::class.java)
    if (notification == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(
        MediaSessionBridge.NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK,
      )
    } else {
      startForeground(MediaSessionBridge.NOTIFICATION_ID, notification)
    }
    running = true
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    running = false
    super.onDestroy()
  }

  companion object {
    private const val EXTRA_NOTIFICATION = "notification"

    @Volatile
    private var running = false

    /** Promotes playback to a foreground service and refreshes its notification. */
    fun keepAlive(context: Context, notification: Notification) {
      if (running) return
      val intent = Intent(context, PlaybackService::class.java)
        .putExtra(EXTRA_NOTIFICATION, notification)
      try {
        ContextCompat.startForegroundService(context, intent)
      } catch (_: Throwable) {
        // Background start restrictions: playback itself is unaffected.
      }
    }

    fun stop(context: Context) {
      running = false
      try {
        context.stopService(Intent(context, PlaybackService::class.java))
      } catch (_: Throwable) {
        // Already gone.
      }
    }
  }
}
