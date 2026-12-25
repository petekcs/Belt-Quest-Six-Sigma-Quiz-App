package app.beltquest

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import java.time.LocalDate

/** Small home screen widget with the day streak. Tapping it opens the game. */
class StreakWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = draw(context)

    companion object {
        fun draw(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, StreakWidget::class.java))
            if (ids.isEmpty()) return

            // Same rule as the game: yesterday's streak stays alive until midnight.
            val days = DailyWidget.prefs(context).getStringSet("days", emptySet()).orEmpty()
            val today = LocalDate.now()
            val done = today.toString() in days
            var day = if (done) today else today.minusDays(1)
            var count = 0
            while (day.toString() in days) {
                count++
                day = day.minusDays(1)
            }

            val views = RemoteViews(context.packageName, R.layout.widget_streak)
            views.setTextViewText(R.id.count, "🔥 $count")
            views.setTextViewText(
                R.id.note,
                when {
                    done -> "day streak\nDone today ✓"
                    count > 0 -> "day streak\nPlay today"
                    else -> "Start a\nstreak"
                },
            )
            views.setOnClickPendingIntent(
                R.id.root,
                PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE),
            )
            manager.updateAppWidget(ids, views)
        }
    }
}
