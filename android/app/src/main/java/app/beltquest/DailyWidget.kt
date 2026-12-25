package app.beltquest

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.time.LocalDate
import kotlin.random.Random

/** Question of the day on the home screen. Answering it counts towards the streak. */
class DailyWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = draw(context)

    override fun onReceive(context: Context, intent: Intent) {
        val prefs = prefs(context)
        val today = LocalDate.now().toString()
        when (intent.action) {
            ANSWER -> {
                val belt = belt(context)
                // A tap on yesterday's question only refreshes the widget.
                if (intent.getStringExtra("day") == today && !prefs.contains("pick-$today-$belt")) {
                    val days = prefs.getStringSet("days", emptySet()).orEmpty() + today
                    prefs.edit()
                        .putInt("pick-$today-$belt", intent.getIntExtra("pick", 0))
                        .putStringSet("days", days.sorted().takeLast(400).toSet())
                        .apply()
                    StreakWidget.draw(context)
                }
                draw(context)
            }
            NEXT_BELT -> {
                prefs.edit().putString("belt", BELTS[(BELTS.indexOf(belt(context)) + 1) % BELTS.size]).apply()
                draw(context)
            }
            else -> super.onReceive(context, intent)
        }
    }

    private fun draw(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        val ids = manager.getAppWidgetIds(ComponentName(context, DailyWidget::class.java))
        if (ids.isEmpty()) return

        val day = LocalDate.now()
        val belt = belt(context)
        val bank = bank(context).getJSONArray(belt)
        val row = bank.getJSONArray((day.toEpochDay() % bank.length()).toInt())
        val right = row.getString(1)
        val options = (1..4).map { row.getString(it) }.shuffled(Random(day.toEpochDay()))
        val picked = prefs(context).getInt("pick-$day-$belt", -1)

        val views = RemoteViews(context.packageName, R.layout.widget_daily)
        views.setTextViewText(R.id.belt, belt.replaceFirstChar { it.uppercase() } + " Belt ⟳")
        views.setTextViewText(R.id.question, row.getString(0))
        views.setOnClickPendingIntent(R.id.belt, broadcast(context, Intent(context, DailyWidget::class.java).setAction(NEXT_BELT)))
        views.setOnClickPendingIntent(
            R.id.title,
            PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE),
        )

        val buttons = intArrayOf(R.id.opt1, R.id.opt2, R.id.opt3, R.id.opt4)
        buttons.forEachIndexed { i, id ->
            val isRight = options[i] == right
            val mark = when {
                picked < 0 -> ""
                isRight -> "✓ "
                i == picked -> "✗ "
                else -> ""
            }
            views.setTextViewText(id, mark + options[i])
            // Once answered, only your pick and the right answer stay, to make room for the reason.
            views.setViewVisibility(id, if (picked < 0 || isRight || i == picked) View.VISIBLE else View.GONE)
            val background = when {
                picked < 0 -> R.drawable.w_opt
                isRight -> R.drawable.w_right
                else -> R.drawable.w_wrong
            }
            views.setInt(id, "setBackgroundResource", background)
            val answer = Intent(context, DailyWidget::class.java)
                .setAction(ANSWER)
                .setData(Uri.parse("beltquest://answer/$day/$i"))
                .putExtra("day", day.toString())
                .putExtra("pick", i)
            views.setOnClickPendingIntent(id, broadcast(context, answer))
        }
        // A row with neither your pick nor the right answer gives its height back.
        intArrayOf(R.id.row1, R.id.row2).forEachIndexed { r, id ->
            val used = picked < 0 || (0..1).any { options[r * 2 + it] == right || r * 2 + it == picked }
            views.setViewVisibility(id, if (used) View.VISIBLE else View.GONE)
        }
        views.setViewVisibility(R.id.why, if (picked < 0) View.GONE else View.VISIBLE)
        views.setTextViewText(R.id.why, row.getString(5) + "")
        manager.updateAppWidget(ids, views)
    }

    private fun broadcast(context: Context, intent: Intent) =
        PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun belt(context: Context) = prefs(context).getString("belt", null) ?: "green"

    /** Reads the same question file the game uses, so there is only one copy to edit. */
    private fun bank(context: Context): JSONObject {
        val script = context.assets.open("js/questions.js").bufferedReader().use { it.readText() }
        val body = script.substringAfter("const BANK =").trim().removeSuffix(";")
        return JSONObject(body.replace(Regex("(?m)^  (\\w+):"), "  \"$1\":"))
    }

    companion object {
        private const val ANSWER = "app.beltquest.ANSWER"
        private const val NEXT_BELT = "app.beltquest.NEXT_BELT"
        private val BELTS = listOf("white", "yellow", "green", "black")

        fun prefs(context: Context) = context.getSharedPreferences("widget", Context.MODE_PRIVATE)
    }
}
