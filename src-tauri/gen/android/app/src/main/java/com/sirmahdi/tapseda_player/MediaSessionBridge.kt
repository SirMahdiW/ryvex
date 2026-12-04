package com.sirmahdi.tapseda_player

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.webkit.WebView
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.media.app.NotificationCompat.MediaStyle
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * Spotify-style media surface for the WebView player.
 *
 * The JavaScript player owns playback; this class mirrors it into a
 * MediaSession so Android shows the track on the lock screen, in the media
 * carousel, in quick settings and in the notification shade. Notification
 * buttons and headset keys are sent back to `window.__sirwMedia`.
 */
class MediaSessionBridge(private val context: Context, private val webView: WebView) {

  companion object {
    const val CHANNEL_ID = "sirw_playback"
    const val NOTIFICATION_ID = 7311
    const val ACTION_PREV = "com.sirmahdi.tapseda_player.PREV"
    const val ACTION_TOGGLE = "com.sirmahdi.tapseda_player.TOGGLE"
    const val ACTION_NEXT = "com.sirmahdi.tapseda_player.NEXT"
    const val WIDGET_PLAY = "com.sirmahdi.tapseda_player.WIDGET_PLAY"

    @Volatile
    var active: MediaSessionBridge? = null

    /** Broadcast receiver hook so the notification works without reopening the app. */
    fun command(action: String) {
      val bridge = active ?: return
      when (action) {
        ACTION_PREV -> bridge.runJs("prev")
        ACTION_TOGGLE -> bridge.runJs("toggle")
        ACTION_NEXT -> bridge.runJs("next")
      }
    }

    fun playFromWidget() {
      active?.runJs("toggle")
    }
  }

  private val artworkExecutor = Executors.newSingleThreadExecutor()
  private var title = "SirW music"
  private var artist = ""
  private var album = ""
  private var coverUrl: String? = null
  private var durationMs = 0L
  private var positionMs = 0L
  private var playing = false
  private var artwork: Bitmap? = null

  /**
   * Set once the session is torn down. Everything that can be reached from a
   * queued main-thread runnable (the JS bridge posts one per state change)
   * checks this first: a released bridge must never touch its shut-down
   * executor again, otherwise Android kills the process with a
   * RejectedExecutionException.
   */
  @Volatile
  private var released = false

  private val session = MediaSessionCompat(context, "SirWMusic").apply {
    setCallback(object : MediaSessionCompat.Callback() {
      override fun onPlay() = runJs("play")
      override fun onPause() = runJs("pause")
      override fun onStop() = runJs("pause")
      override fun onSkipToNext() = runJs("next")
      override fun onSkipToPrevious() = runJs("prev")
      override fun onSeekTo(pos: Long) {
        val seconds = pos.coerceAtLeast(0L) / 1000.0
        webView.post { webView.evaluateJavascript("window.__sirwMedia && window.__sirwMedia.seek($seconds)", null) }
      }
    })
    isActive = true
    setFlags(MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS or MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS)
  }

  init {
    active = this
    createChannel()
  }

  /** JS entry point: one JSON payload per track/state change. */
  fun update(payload: String) {
    if (released) return
    val json = try {
      JSONObject(payload)
    } catch (_: Throwable) {
      return
    }
    title = json.optString("title", "SirW music").ifBlank { "SirW music" }
    artist = json.optString("artist", "")
    album = json.optString("album", "")
    durationMs = json.optLong("duration", 0L).coerceAtLeast(0L)
    positionMs = json.optLong("position", 0L).coerceAtLeast(0L)
    playing = json.optBoolean("isPlaying", false)
    val nextCover = json.optString("cover", "").ifBlank { null }

    if (nextCover != coverUrl) {
      coverUrl = nextCover
      artwork = null
      if (nextCover != null) loadArtwork(nextCover)
    }

    pushMetadata()
    postNotification()
    SirWWidgetProvider.pushTrack(context, title, artist, playing)
  }

  /** Playback stopped: drop the metadata and the notification but keep the
   *  session (and its executor) alive, so the next track can reuse it. */
  fun clear() {
    if (released) return
    title = "SirW music"
    artist = ""
    album = ""
    coverUrl = null
    artwork = null
    durationMs = 0L
    positionMs = 0L
    playing = false
    session.setMetadata(null)
    session.setPlaybackState(
      PlaybackStateCompat.Builder()
        .setState(PlaybackStateCompat.STATE_STOPPED, 0L, 0f)
        .build()
    )
    NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
    SirWWidgetProvider.pushTrack(context, "", "", false)
  }

  fun release() {
    if (released) return
    released = true
    if (active === this) active = null
    try {
      artworkExecutor.shutdownNow()
    } catch (_: Throwable) {
      // Already shut down; nothing to do.
    }
    try {
      session.isActive = false
      session.release()
    } catch (_: Throwable) {
      // The platform session may already be gone.
    }
    NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
  }

  private fun runJs(command: String) {
    webView.post {
      webView.evaluateJavascript("window.__sirwMedia && window.__sirwMedia.$command()", null)
    }
  }

  private fun pushMetadata() {
    if (released) return
    val builder = MediaMetadataCompat.Builder()
      .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
      .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
      .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, album)
      .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs)
    artwork?.let { builder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, it) }
    session.setMetadata(builder.build())

    val state = if (playing) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED
    val speed = if (playing) 1f else 0f
    session.setPlaybackState(
      PlaybackStateCompat.Builder()
        .setActions(
          PlaybackStateCompat.ACTION_PLAY or
            PlaybackStateCompat.ACTION_PAUSE or
            PlaybackStateCompat.ACTION_PLAY_PAUSE or
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS or
            PlaybackStateCompat.ACTION_SEEK_TO or
            PlaybackStateCompat.ACTION_STOP
        )
        .setState(state, positionMs, speed)
        .build()
    )
  }

  private fun postNotification() {
    if (released) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) !=
      android.content.pm.PackageManager.PERMISSION_GRANTED
    ) {
      return
    }

    val openIntent = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val contentIntent = PendingIntent.getActivity(
      context,
      0,
      openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(R.drawable.ic_stat_sirw)
      .setContentTitle(title)
      .setContentText(artist)
      .setContentIntent(contentIntent)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(playing)
      .setShowWhen(false)
      .setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .addAction(R.drawable.ic_media_prev, "Previous", action(ACTION_PREV, 11))
      .addAction(
        if (playing) R.drawable.ic_media_pause else R.drawable.ic_media_play,
        if (playing) "Pause" else "Play",
        action(ACTION_TOGGLE, 12)
      )
      .addAction(R.drawable.ic_media_next, "Next", action(ACTION_NEXT, 13))
      .setStyle(MediaStyle().setMediaSession(session.sessionToken).setShowActionsInCompactView(0, 1, 2))

    artwork?.let { builder.setLargeIcon(it) }

    try {
      NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, builder.build())
    } catch (_: SecurityException) {
      // Notifications were denied by the system; playback itself is unaffected.
    }
  }

  private fun action(actionName: String, requestCode: Int): PendingIntent {
    val intent = Intent(context, MediaActionReceiver::class.java).apply { action = actionName }
    return PendingIntent.getBroadcast(
      context,
      requestCode,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun loadArtwork(url: String) {
    if (released) return
    val task = Runnable {
      val bitmap = try {
        val connection = (URL(url).openConnection() as HttpURLConnection).apply {
          connectTimeout = 6000
          readTimeout = 6000
          setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) SirWMusic")
        }
        connection.inputStream.use { BitmapFactory.decodeStream(it) }
      } catch (_: Throwable) {
        null
      }
      if (bitmap != null && !released && url == coverUrl) {
        artwork = bitmap
        webView.post {
          if (!released && url == coverUrl) {
            pushMetadata()
            postNotification()
          }
        }
      }
    }
    try {
      artworkExecutor.execute(task)
    } catch (_: java.util.concurrent.RejectedExecutionException) {
      // The bridge was released between the check and the hand-off.
    }
  }

  private fun createChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val channel = NotificationChannel(CHANNEL_ID, "Playback", NotificationManager.IMPORTANCE_LOW).apply {
      description = "Media controls for SirW music"
      setShowBadge(false)
      lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
    }
    manager.createNotificationChannel(channel)
  }
}
