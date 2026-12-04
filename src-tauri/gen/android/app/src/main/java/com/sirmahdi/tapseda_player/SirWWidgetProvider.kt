package com.sirmahdi.tapseda_player

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

/**
 * Home-screen widget. Shows the current track (or an invite to open the app)
 * and a play/pause button that asks the WebView player to toggle.
 */
class SirWWidgetProvider : AppWidgetProvider() {

  companion object {
    private const val PREFS = "sirw_widget"
    private const val KEY_TITLE = "title"
    private const val KEY_ARTIST = "artist"
    private const val KEY_PLAYING = "playing"

    /** Called by the media bridge whenever the track or playback state changes. */
    fun pushTrack(context: Context, title: String, artist: String, playing: Boolean) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        .putString(KEY_TITLE, title)
        .putString(KEY_ARTIST, artist)
        .putBoolean(KEY_PLAYING, playing)
        .apply()
      refresh(context)
    }

    fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(context, SirWWidgetProvider::class.java))
      if (ids.isEmpty()) return
      for (id in ids) manager.updateAppWidget(id, build(context))
    }

    private fun build(context: Context): RemoteViews {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val title = prefs.getString(KEY_TITLE, "")?.ifBlank { null } ?: "SirW music"
      val artist = prefs.getString(KEY_ARTIST, "")?.ifBlank { null } ?: "برای پخش، برنامه را باز کن"
      val playing = prefs.getBoolean(KEY_PLAYING, false)

      val views = RemoteViews(context.packageName, R.layout.widget_sirw)
      views.setTextViewText(R.id.widget_title, title)
      views.setTextViewText(R.id.widget_subtitle, artist)
      views.setImageViewResource(
        R.id.widget_play,
        if (playing) R.drawable.ic_media_pause else R.drawable.ic_media_play
      )
      views.setInt(R.id.widget_play, "setColorFilter", 0xFF000000.toInt())

      val openIntent = Intent(context, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
      }
      val openPending = PendingIntent.getActivity(
        context,
        100,
        openIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )

      val playIntent = Intent(context, MainActivity::class.java).apply {
        action = MediaSessionBridge.WIDGET_PLAY
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
      }
      val playPending = PendingIntent.getActivity(
        context,
        101,
        playIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )

      views.setOnClickPendingIntent(R.id.widget_root, openPending)
      views.setOnClickPendingIntent(R.id.widget_play, playPending)
      return views
    }
  }

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) manager.updateAppWidget(id, build(context))
  }
}
