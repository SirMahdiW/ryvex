package com.sirmahdi.tapseda_player

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.widget.RemoteViews
import java.util.concurrent.ConcurrentHashMap

/**
 * Home-screen music widget for SirW music.
 *
 * Supported layouts (chosen from the widget size the launcher reports):
 *  - small   (~150x100): artwork, title, artist, play/pause, next.
 *  - medium  (~320x136): artwork, title, artist, prev / play / next, progress, duration.
 *  - large   (~460x460): artwork, title, artist, prev / play / next, progress,
 *                       duration, shuffle, repeat, lyric preview, artwork tap.
 *
 * Every visible control is wired to a real action:
 *  - artwork / root / title area -> open MainActivity / Now Playing
 *  - play/pause                    -> MediaSessionBridge.ACTION_TOGGLE -> WebView JS
 *  - prev / next                   -> MediaSessionBridge.ACTION_PREV / ACTION_NEXT
 *  - shuffle / repeat              -> MediaSessionBridge.ACTION_SHUFFLE / ACTION_REPEAT
 *  - progress seek bar             -> MediaSessionBridge.ACTION_SEEK -> WebView JS seek
 *
 * No playback logic lives here; all state arrives through `MediaSessionBridge`.
 */
class SirWWidgetProvider : AppWidgetProvider() {

  companion object {
    private const val PREFS = "sirw_widget"
    private const val KEY_TITLE = "title"
    private const val KEY_ARTIST = "artist"
    private const val KEY_PLAYING = "playing"
    private const val KEY_POSITION_MS = "position_ms"
    private const val KEY_DURATION_MS = "duration_ms"
    private const val KEY_SHUFFLE = "shuffle"
    private const val KEY_REPEAT = "repeat"
    private const val KEY_NEXT_TITLE = "next_title"
    private const val KEY_NEXT_ARTIST = "next_artist"
    private const val KEY_COVER = "cover"
    private const val KEY_LYRIC = "lyric"
    private const val KEY_THEME = "theme"

    /** Accent palette ids generated in res/drawable for each web theme. */
    private data class Accent(
      val background: Int,
      val play: Int,
      val shuffleOn: Int,
      val repeatOn: Int,
    )

    private fun accentFor(theme: String): Accent = when (theme) {
      "obsidian" -> Accent(
        R.drawable.widget_background_indigo,
        R.drawable.widget_play_bg_indigo,
        R.drawable.ic_widget_shuffle_indigo,
        R.drawable.ic_widget_repeat_indigo,
      )
      "aurora" -> Accent(
        R.drawable.widget_background_rose,
        R.drawable.widget_play_bg_rose,
        R.drawable.ic_widget_shuffle_rose,
        R.drawable.ic_widget_repeat_rose,
      )
      else -> Accent(
        R.drawable.widget_background_green,
        R.drawable.widget_play_bg_green,
        R.drawable.ic_widget_shuffle_green,
        R.drawable.ic_widget_repeat_green,
      )
    }

    /** Called when the listener picks another theme, before anything plays. */
    fun pushTheme(context: Context, theme: String) {
      val store = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      if (store.getString(KEY_THEME, "") == theme) return
      store.edit().putString(KEY_THEME, theme).apply()
      refresh(context)
    }

    /** Called by the media bridge whenever the track or playback state changes. */
    fun pushTrack(context: Context, title: String, artist: String, playing: Boolean) {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      prefs.putString(KEY_TITLE, title)
      prefs.putString(KEY_ARTIST, artist)
      prefs.putBoolean(KEY_PLAYING, playing)
      prefs.apply()
      refresh(context)
    }

    fun pushState(
      context: Context,
      title: String,
      artist: String,
      playing: Boolean,
      positionMs: Long,
      durationMs: Long,
      shuffle: Boolean,
      repeat: Boolean,
      nextTitle: String,
      nextArtist: String,
      cover: String,
      lyric: String,
    ) {
      val store = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      // Progress arrives several times a minute while everything else changes
      // rarely. Rebuilding every RemoteViews on each tick is wasteful, so only
      // a real state change triggers a full rebuild; a position-only update
      // patches the progress bar and clock.
      val changed =
        store.getString(KEY_TITLE, "") != title ||
          store.getString(KEY_ARTIST, "") != artist ||
          store.getBoolean(KEY_PLAYING, false) != playing ||
          store.getLong(KEY_DURATION_MS, 0L) != durationMs ||
          store.getBoolean(KEY_SHUFFLE, false) != shuffle ||
          store.getBoolean(KEY_REPEAT, false) != repeat ||
          store.getString(KEY_NEXT_TITLE, "") != nextTitle ||
          store.getString(KEY_NEXT_ARTIST, "") != nextArtist ||
          store.getString(KEY_COVER, "") != cover ||
          store.getString(KEY_LYRIC, "") != lyric

      store.edit()
        .putString(KEY_TITLE, title)
        .putString(KEY_ARTIST, artist)
        .putBoolean(KEY_PLAYING, playing)
        .putLong(KEY_POSITION_MS, positionMs)
        .putLong(KEY_DURATION_MS, durationMs)
        .putBoolean(KEY_SHUFFLE, shuffle)
        .putBoolean(KEY_REPEAT, repeat)
        .putString(KEY_NEXT_TITLE, nextTitle)
        .putString(KEY_NEXT_ARTIST, nextArtist)
        .putString(KEY_COVER, cover)
        .putString(KEY_LYRIC, lyric)
        .apply()

      if (changed) refresh(context) else refreshProgress(context, positionMs, durationMs)
    }

    fun clear(context: Context) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
      refresh(context)
    }

    fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(context, SirWWidgetProvider::class.java))
      if (ids.isEmpty()) return
      for (id in ids) manager.updateAppWidget(id, buildViews(context, id))
    }

    /** Patch only the progress bar + clock, leaving the rest of the view alone. */
    private fun refreshProgress(context: Context, positionMs: Long, durationMs: Long) {
      val manager = AppWidgetManager.getInstance(context) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(context, SirWWidgetProvider::class.java))
      if (ids.isEmpty()) return
      val totalSec = (durationMs / 1000L).toInt().coerceAtLeast(0)
      val currentSec = (positionMs / 1000L).toInt().coerceAtLeast(0)
      for (id in ids) {
        val layout = layoutId(context, id)
        val views = RemoteViews(context.packageName, layout)
        // RemoteViews.setProgressBar's argument order (max vs progress) is easy
        // to get wrong, so call the two ProgressBar methods by name instead.
        views.setInt(R.id.widget_progress, "setMax", totalSec.coerceAtLeast(1))
        views.setInt(R.id.widget_progress, "setProgress", currentSec.coerceAtMost(totalSec))
        if (layout != R.layout.widget_sirw_small) {
          views.setTextViewText(R.id.widget_time, formatClock(currentSec))
          views.setTextViewText(R.id.widget_time_total, formatClock(totalSec))
        }
        try {
          manager.partiallyUpdateAppWidget(id, views)
        } catch (_: Throwable) {
          // The launcher may have removed the widget between the two calls.
        }
      }
    }

    private fun subtitleFor(title: String, artist: String): String = when {
      title.isBlank() -> "Tap to play"
      else -> artist.ifBlank { "SirW music" }
    }

    private fun formatClock(seconds: Int): String {
      val safe = seconds.coerceAtLeast(0)
      // Locale.US keeps the clock in ASCII digits; the device locale (fa-IR)
      // would otherwise render ۰۱۲۳ and look broken on the home screen.
      return String.format(java.util.Locale.US, "%d:%02d", safe / 60, safe % 60)
    }

    /**
     * Current footprint in dp. The option keys must be the AppWidgetManager
     * constants: a literal "minWidth" lookup silently falls back to the
     * defaults, which used to pin every widget to the small layout.
     */
    private fun widgetSize(context: Context, widgetId: Int): Pair<Float, Float> {
      val options = try {
        AppWidgetManager.getInstance(context)?.getAppWidgetOptions(widgetId)
      } catch (_: Exception) {
        null
      }
      // Some launchers report 0 until the first resize; use the 4x2 footprint
      // the medium card is designed around instead of collapsing to small.
      val width = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) ?: 0
      val height = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) ?: 0
      return (if (width > 0) width.toFloat() else 320f) to
        (if (height > 0) height.toFloat() else 146f)
    }

    private fun layoutId(context: Context, widgetId: Int): Int {
      val (widthDp, heightDp) = widgetSize(context, widgetId)
      // Truly adaptive: the medium card needs both width and height headroom.
      // A tall-narrow cell falls back to the small card instead of squeezing.
      return when {
        widthDp >= 460f -> R.layout.widget_sirw_large
        widthDp >= 230f && heightDp >= 110f -> R.layout.widget_sirw
        else -> R.layout.widget_sirw_small
      }
    }

    fun buildViews(context: Context, widgetId: Int): RemoteViews {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val title = prefs.getString(KEY_TITLE, "") ?: ""
      val artist = prefs.getString(KEY_ARTIST, "") ?: ""
      val playing = prefs.getBoolean(KEY_PLAYING, false)
      // With no track loaded the stored clock belongs to the previous session;
      // showing it would look like a frozen, half-played song.
      val hasTrack = title.isNotBlank()
      val positionMs = if (hasTrack) prefs.getLong(KEY_POSITION_MS, 0L) else 0L
      val durationMs = if (hasTrack) prefs.getLong(KEY_DURATION_MS, 0L) else 0L
      val shuffle = prefs.getBoolean(KEY_SHUFFLE, false)
      val repeat = prefs.getBoolean(KEY_REPEAT, false)
      val nextTitle = if (hasTrack) prefs.getString(KEY_NEXT_TITLE, "") ?: "" else ""
      val nextArtist = prefs.getString(KEY_NEXT_ARTIST, "") ?: ""
      val cover = prefs.getString(KEY_COVER, "") ?: ""
      val lyric = prefs.getString(KEY_LYRIC, "") ?: ""

      AppWidgetManager.getInstance(context) ?: return buildMedium(context, prefs, "", "", false, 0, 0, "", "", "", "")
      val (widthDp, heightDp) = widgetSize(context, widgetId)
      android.util.Log.d("SirWWidget", "widget id=$widgetId ${widthDp.toInt()}x${heightDp.toInt()}dp")

      val layout = when {
        widthDp >= 460f -> R.layout.widget_sirw_large
        widthDp >= 230f && heightDp >= 110f -> R.layout.widget_sirw
        else -> R.layout.widget_sirw_small
      }
      val views = when (layout) {
        R.layout.widget_sirw_large -> buildLarge(context, prefs, title, artist, playing, positionMs, durationMs, shuffle, repeat, nextTitle, nextArtist, cover, lyric)
        R.layout.widget_sirw -> buildMedium(context, prefs, title, artist, playing, positionMs, durationMs, nextTitle, nextArtist, cover, lyric)
        else -> buildSmall(context, prefs, title, artist, playing, positionMs, durationMs)
      }

      // The widget uses the same accent as the app theme.
      val accent = accentFor(prefs.getString(KEY_THEME, "") ?: "")
      views.setInt(R.id.widget_root, "setBackgroundResource", accent.background)
      views.setInt(R.id.widget_play, "setBackgroundResource", accent.play)
      if (layout == R.layout.widget_sirw_large) {
        views.setImageViewResource(
          R.id.widget_shuffle,
          if (shuffle) accent.shuffleOn else R.drawable.ic_widget_shuffle_off,
        )
        views.setImageViewResource(
          R.id.widget_repeat,
          if (repeat) accent.repeatOn else R.drawable.ic_widget_repeat_off,
        )
      }

      val rootPending = PendingIntent.getActivity(
        context,
        100,
        Intent(context, MainActivity::class.java).apply {
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        },
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.widget_root, rootPending)
      val openNowPending = PendingIntent.getActivity(
        context,
        102,
        Intent(context, MainActivity::class.java).apply {
          action = MediaSessionBridge.WIDGET_OPEN
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        },
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.widget_art, openNowPending)
      return views
    }

    /**
     * Transport buttons broadcast into the player instead of opening the UI.
     * A foreground service keeps the process alive in the background, so the
     * receiver can still reach the player when the app is not on screen.
     * If the process was killed there is no audio to control, so the tap stays
     * silent rather than dragging the user into the app.
     */
    private fun actionIntent(context: Context, requestCode: Int, action: String): PendingIntent =
      PendingIntent.getBroadcast(
        context,
        requestCode,
        Intent(context, MediaActionReceiver::class.java).apply { this.action = action },
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

    private fun buildSmall(
      context: Context,
      prefs: android.content.SharedPreferences,
      title: String,
      artist: String,
      playing: Boolean,
      positionMs: Long,
      durationMs: Long,
    ): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.widget_sirw_small)
      views.setTextViewText(R.id.widget_title, title.ifBlank { "SirW music" })
      views.setTextViewText(R.id.widget_subtitle, subtitleFor(title, artist))
      views.setImageViewResource(R.id.widget_play, if (playing) R.drawable.ic_media_pause else R.drawable.ic_media_play)
      views.setImageViewResource(R.id.widget_prev, R.drawable.ic_media_prev)
      views.setImageViewResource(R.id.widget_next, R.drawable.ic_media_next)
      val playPending = actionIntent(context, 12, MediaSessionBridge.ACTION_TOGGLE)
      views.setOnClickPendingIntent(R.id.widget_play, playPending)
      val nextPending = actionIntent(context, 13, MediaSessionBridge.ACTION_NEXT)
      views.setOnClickPendingIntent(R.id.widget_next, nextPending)
      val prevPending = actionIntent(context, 11, MediaSessionBridge.ACTION_PREV)
      views.setOnClickPendingIntent(R.id.widget_prev, prevPending)
      val art = loadArtwork(context, prefs.getString(KEY_COVER, "") ?: "")
      if (art != null) views.setImageViewBitmap(R.id.widget_art, art)
      val totalSec = (durationMs / 1000L).toInt().coerceAtLeast(0)
      val currentSec = (positionMs / 1000L).toInt().coerceAtLeast(0)
      views.setInt(R.id.widget_progress, "setMax", totalSec.coerceAtLeast(1))
      views.setInt(R.id.widget_progress, "setProgress", currentSec.coerceAtMost(totalSec))
      return views
    }

    private fun buildMedium(
      context: Context,
      prefs: android.content.SharedPreferences,
      title: String,
      artist: String,
      playing: Boolean,
      positionMs: Long,
      durationMs: Long,
      nextTitle: String,
      nextArtist: String,
      cover: String,
      lyric: String,
    ): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.widget_sirw)
      views.setTextViewText(R.id.widget_title, title.ifBlank { "SirW music" })
      views.setTextViewText(R.id.widget_subtitle, subtitleFor(title, artist))
      views.setImageViewResource(R.id.widget_play, if (playing) R.drawable.ic_media_pause else R.drawable.ic_media_play)
      views.setImageViewResource(R.id.widget_prev, R.drawable.ic_media_prev)
      views.setImageViewResource(R.id.widget_next, R.drawable.ic_media_next)
      val totalSec = (durationMs / 1000L).toInt().coerceAtLeast(0)
      val currentSec = (positionMs / 1000L).toInt().coerceAtLeast(0)
      views.setInt(R.id.widget_progress, "setMax", totalSec.coerceAtLeast(1))
      views.setInt(R.id.widget_progress, "setProgress", currentSec.coerceAtMost(totalSec))
      views.setTextViewText(R.id.widget_time, formatClock(currentSec))
      views.setTextViewText(R.id.widget_time_total, formatClock(totalSec))
      val upNext = nextTitle.trim()
      if (upNext.isNotEmpty()) {
        views.setTextViewText(R.id.widget_next_track, "Next · $upNext")
        views.setViewVisibility(R.id.widget_next_track, android.view.View.VISIBLE)
      } else {
        views.setViewVisibility(R.id.widget_next_track, android.view.View.GONE)
      }
      val art = loadArtwork(context, prefs.getString(KEY_COVER, "") ?: "")
      if (art != null) views.setImageViewBitmap(R.id.widget_art, art)
      // A widget cannot know where inside the bar a tap landed, so the progress
      // row opens Now Playing instead of pretending to seek.
      val timelinePending = PendingIntent.getActivity(
        context,
        103,
        Intent(context, MainActivity::class.java).apply {
          action = MediaSessionBridge.WIDGET_OPEN
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        },
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.widget_seek, timelinePending)
      val playPending = actionIntent(context, 12, MediaSessionBridge.ACTION_TOGGLE)
      views.setOnClickPendingIntent(R.id.widget_play, playPending)
      val prevPending = actionIntent(context, 11, MediaSessionBridge.ACTION_PREV)
      views.setOnClickPendingIntent(R.id.widget_prev, prevPending)
      val nextPending = actionIntent(context, 13, MediaSessionBridge.ACTION_NEXT)
      views.setOnClickPendingIntent(R.id.widget_next, nextPending)
      return views
    }

    private fun buildLarge(
      context: Context,
      prefs: android.content.SharedPreferences,
      title: String,
      artist: String,
      playing: Boolean,
      positionMs: Long,
      durationMs: Long,
      shuffle: Boolean,
      repeat: Boolean,
      nextTitle: String,
      nextArtist: String,
      cover: String,
      lyric: String,
    ): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.widget_sirw_large)
      views.setTextViewText(R.id.widget_title, title.ifBlank { "SirW music" })
      views.setTextViewText(R.id.widget_subtitle, subtitleFor(title, artist))
      views.setTextViewText(R.id.widget_lyric, lyric.ifBlank { "No lyrics yet" })
      views.setImageViewResource(R.id.widget_play, if (playing) R.drawable.ic_media_pause else R.drawable.ic_media_play)
      views.setImageViewResource(R.id.widget_prev, R.drawable.ic_media_prev)
      views.setImageViewResource(R.id.widget_next, R.drawable.ic_media_next)
      views.setImageViewResource(R.id.widget_shuffle, if (shuffle) R.drawable.ic_widget_shuffle else R.drawable.ic_widget_shuffle_off)
      views.setImageViewResource(R.id.widget_repeat, if (repeat) R.drawable.ic_widget_repeat else R.drawable.ic_widget_repeat_off)
      val totalSec = (durationMs / 1000L).toInt().coerceAtLeast(0)
      val currentSec = (positionMs / 1000L).toInt().coerceAtLeast(0)
      views.setInt(R.id.widget_progress, "setMax", totalSec.coerceAtLeast(1))
      views.setInt(R.id.widget_progress, "setProgress", currentSec.coerceAtMost(totalSec))
      views.setTextViewText(R.id.widget_time, formatClock(currentSec))
      views.setTextViewText(R.id.widget_time_total, formatClock(totalSec))
      val upNext = nextTitle.trim()
      if (upNext.isNotEmpty()) {
        views.setTextViewText(R.id.widget_next_track, "Next · $upNext")
        views.setViewVisibility(R.id.widget_next_track, android.view.View.VISIBLE)
      } else {
        views.setViewVisibility(R.id.widget_next_track, android.view.View.GONE)
      }
      val art = loadArtwork(context, prefs.getString(KEY_COVER, "") ?: "")
      if (art != null) views.setImageViewBitmap(R.id.widget_art, art)
      val playPending = actionIntent(context, 12, MediaSessionBridge.ACTION_TOGGLE)
      views.setOnClickPendingIntent(R.id.widget_play, playPending)
      val prevPending = actionIntent(context, 11, MediaSessionBridge.ACTION_PREV)
      views.setOnClickPendingIntent(R.id.widget_prev, prevPending)
      val nextPending = actionIntent(context, 13, MediaSessionBridge.ACTION_NEXT)
      views.setOnClickPendingIntent(R.id.widget_next, nextPending)
      val shufflePending = actionIntent(context, 14, MediaSessionBridge.ACTION_SHUFFLE)
      views.setOnClickPendingIntent(R.id.widget_shuffle, shufflePending)
      val repeatPending = actionIntent(context, 15, MediaSessionBridge.ACTION_REPEAT)
      views.setOnClickPendingIntent(R.id.widget_repeat, repeatPending)
      // A widget cannot know where inside the bar a tap landed, so the progress
      // row opens Now Playing instead of pretending to seek.
      val timelinePending = PendingIntent.getActivity(
        context,
        103,
        Intent(context, MainActivity::class.java).apply {
          action = MediaSessionBridge.WIDGET_OPEN
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        },
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.widget_seek, timelinePending)
      val lyricsPending = PendingIntent.getActivity(
        context,
        103,
        Intent(context, MainActivity::class.java).apply {
          action = MediaSessionBridge.WIDGET_LYRICS
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        },
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.widget_lyric, lyricsPending)
      return views
    }

    private fun loadArtwork(context: Context, url: String): Bitmap? {
      if (url.isBlank()) return null
      val cached = ArtworkCache.get(url)
      if (cached == null) ArtworkCache.request(context, url)
      return cached
    }

    /**
     * Small, bounded artwork cache. Downloads happen off the main thread: a
     * widget refresh runs on the UI thread and must never wait on the network.
     * The first render shows the placeholder; the finished bitmap triggers a
     * single refresh.
     */
    private class ArtworkCache {
      companion object {
        private const val MAX_ENTRIES = 12
        // A widget never shows art larger than ~140dp. Keeping the original
        // cover (often 1000px+) in the RemoteViews costs a few megabytes per
        // update, which some launchers refuse to render at all.
        private const val MAX_ART_PX = 360
        private val cache = ConcurrentHashMap<String, Bitmap>()
        private val loading = java.util.concurrent.ConcurrentHashMap.newKeySet<String>()

        fun get(url: String): Bitmap? = cache[url]

        fun request(context: Context, url: String) {
          if (cache.containsKey(url) || !loading.add(url)) return
          val appContext = context.applicationContext
          Thread {
            val bitmap = download(url)
            loading.remove(url)
            if (bitmap != null) {
              if (cache.size >= MAX_ENTRIES) cache.clear()
              cache[url] = bitmap
              android.os.Handler(android.os.Looper.getMainLooper()).post { refresh(appContext) }
            }
          }.apply { isDaemon = true }.start()
        }

        private fun download(url: String): Bitmap? = try {
          val connection = java.net.URL(url).openConnection() as java.net.HttpURLConnection
          connection.connectTimeout = 6000
          connection.readTimeout = 6000
          connection.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) SirWMusic")
          val bytes = connection.inputStream.use { it.readBytes() }
          val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
          BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
          val largest = maxOf(bounds.outWidth, bounds.outHeight)
          val options = BitmapFactory.Options().apply {
            inSampleSize = if (largest > MAX_ART_PX) largest / MAX_ART_PX else 1
          }
          val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options) ?: return null
          val side = maxOf(decoded.width, decoded.height)
          val resized = if (side <= MAX_ART_PX) {
            decoded
          } else {
            val scale = MAX_ART_PX.toFloat() / side
            val scaled = Bitmap.createScaledBitmap(
              decoded,
              (decoded.width * scale).toInt().coerceAtLeast(1),
              (decoded.height * scale).toInt().coerceAtLeast(1),
              true,
            )
            if (scaled !== decoded) decoded.recycle()
            scaled
          }
          roundCorners(resized)
        } catch (_: Throwable) {
          null
        }

        /** RemoteViews cannot clip an ImageView, so the cover is rounded here. */
        private fun roundCorners(source: Bitmap): Bitmap {
          val width = source.width
          val height = source.height
          val output = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
          val canvas = android.graphics.Canvas(output)
          val paint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
            isFilterBitmap = true
          }
          val radius = minOf(width, height) * 0.18f
          val path = android.graphics.Path().apply {
            addRoundRect(
              android.graphics.RectF(0f, 0f, width.toFloat(), height.toFloat()),
              radius,
              radius,
              android.graphics.Path.Direction.CW,
            )
          }
          canvas.clipPath(path)
          canvas.drawBitmap(source, 0f, 0f, paint)
          if (output !== source) source.recycle()
          return output
        }
      }
    }
  }

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) manager.updateAppWidget(id, buildViews(context, id))
  }

  /** The launcher resizes in place; rebuild so the right layout appears. */
  override fun onAppWidgetOptionsChanged(
    context: Context,
    manager: AppWidgetManager,
    appWidgetId: Int,
    newOptions: android.os.Bundle,
  ) {
    manager.updateAppWidget(appWidgetId, buildViews(context, appWidgetId))
  }

  override fun onDeleted(context: Context, appWidgetIds: IntArray) {}
}
