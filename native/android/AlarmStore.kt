package com.chalbhai.steps

import android.app.AlarmManager
import android.app.PendingIntent
import java.util.Calendar
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONObject

/**
 * Small local alarm registry. It stores only the data needed to recreate
 * AlarmManager entries after reboot or wall-clock changes.
 */
object AlarmStore {
    private const val PREFS = "chal_bhai_alarms"

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun schedule(
        context: Context,
        id: Int,
        triggerAt: Long,
        title: String,
        body: String,
        toneUri: String?,
        snoozeMinutes: Int = 15,
        repeatDays: List<Int> = emptyList(),
        baseTriggerAt: Long = triggerAt,
        wallClockHour: Int? = null,
        wallClockMinute: Int? = null
    ) {
        val baseClock = Calendar.getInstance().apply { timeInMillis = baseTriggerAt }
        val record = JSONObject()
            .put("id", id)
            .put("triggerAt", triggerAt)
            .put("title", title)
            .put("body", body)
            .put("toneUri", toneUri ?: JSONObject.NULL)
            .put("snoozeMinutes", snoozeMinutes.coerceIn(1, 60))
            .put("repeatDays", org.json.JSONArray(repeatDays.filter { it in 0..6 }.distinct()))
            .put("baseTriggerAt", baseTriggerAt)
            .put("wallClockHour", (wallClockHour ?: baseClock.get(Calendar.HOUR_OF_DAY)).coerceIn(0, 23))
            .put("wallClockMinute", (wallClockMinute ?: baseClock.get(Calendar.MINUTE)).coerceIn(0, 59))
        prefs(context).edit().putString(id.toString(), record.toString()).apply()
        scheduleStored(context, record)
    }

    /** Computes the next local wall-clock occurrence, respecting timezone and DST changes. */
    private fun nextOccurrence(baseTriggerAt: Long, repeatDays: List<Int>, now: Long, wallClockHour: Int? = null, wallClockMinute: Int? = null): Long? {
        if (repeatDays.isEmpty()) return null
        val base = Calendar.getInstance().apply { timeInMillis = baseTriggerAt }
        val candidate = Calendar.getInstance().apply {
            timeInMillis = now
            set(Calendar.HOUR_OF_DAY, (wallClockHour ?: base.get(Calendar.HOUR_OF_DAY)).coerceIn(0, 23))
            set(Calendar.MINUTE, (wallClockMinute ?: base.get(Calendar.MINUTE)).coerceIn(0, 59))
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        for (offset in 0..7) {
            val day = (candidate.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, offset) }
            val appDay = day.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY
            if (appDay in repeatDays && day.timeInMillis > now) return day.timeInMillis
        }
        return null
    }

    /** Called before ringing starts. Advance repeats before playback so a ringing alarm is never lost. */
    fun onAlarmTriggered(context: Context, intent: Intent) {
        val id = intent.getIntExtra("alarmId", 0)
        val repeatDays = intent.getIntArrayExtra("repeatDays")?.toList().orEmpty().filter { it in 0..6 }.distinct()
        if (repeatDays.isEmpty()) {
            prefs(context).edit().remove(id.toString()).apply()
            return
        }
        val baseTriggerAt = intent.getLongExtra("baseTriggerAt", System.currentTimeMillis())
        val nextAt = nextOccurrence(baseTriggerAt, repeatDays, System.currentTimeMillis(), intent.getIntExtra("wallClockHour", -1).takeIf { it in 0..23 }, intent.getIntExtra("wallClockMinute", -1).takeIf { it in 0..59 })
        if (nextAt == null) {
            prefs(context).edit().remove(id.toString()).apply()
            return
        }
        schedule(context, id, nextAt,
            intent.getStringExtra("title") ?: "Chal bhai, walk ka time!",
            intent.getStringExtra("body") ?: "Time for a walk.",
            intent.getStringExtra("toneUri"),
            intent.getIntExtra("snoozeMinutes", 15), repeatDays, baseTriggerAt,
            intent.getIntExtra("wallClockHour", -1).takeIf { it in 0..23 },
            intent.getIntExtra("wallClockMinute", -1).takeIf { it in 0..59 })
    }

    fun cancel(context: Context, id: Int) {
        val intent = Intent(context, AlarmReceiver::class.java)
        val pending = PendingIntent.getBroadcast(
            context, id, intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
        )
        if (pending != null) {
            val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            manager.cancel(pending)
            pending.cancel()
        }
        prefs(context).edit().remove(id.toString()).apply()
    }

    fun rescheduleAll(context: Context) {
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) return
        prefs(context).all.values.forEach { raw ->
            if (raw is String) {
                try {
                    val record = JSONObject(raw)
                    val repeatJson = record.optJSONArray("repeatDays") ?: org.json.JSONArray()
                    val repeatDays = (0 until repeatJson.length()).mapNotNull { index ->
                        repeatJson.optInt(index).takeIf { it in 0..6 }
                    }.distinct()
                    if (repeatDays.isNotEmpty()) {
                        val baseAt = record.optLong("baseTriggerAt", record.optLong("triggerAt"))
                        val nextAt = nextOccurrence(baseAt, repeatDays, System.currentTimeMillis(), record.optInt("wallClockHour", -1).takeIf { it in 0..23 }, record.optInt("wallClockMinute", -1).takeIf { it in 0..59 })
                        if (nextAt != null) {
                            record.put("triggerAt", nextAt)
                            prefs(context).edit().putString(record.optInt("id").toString(), record.toString()).apply()
                            scheduleStored(context, record)
                        } else prefs(context).edit().remove(record.optInt("id").toString()).apply()
                    } else if (record.optLong("triggerAt") > System.currentTimeMillis()) {
                        scheduleStored(context, record)
                    } else prefs(context).edit().remove(record.optInt("id").toString()).apply()
                } catch (_: Exception) {
                    // Ignore a corrupt entry; other alarms can still be restored.
                }
            }
        }
    }

    private fun scheduleStored(context: Context, record: JSONObject) {
        val id = record.getInt("id")
        val triggerAt = record.getLong("triggerAt")
        val title = record.optString("title", "Chal bhai, walk ka time!")
        val body = record.optString("body", "Time for a walk.")
        val tone = if (record.isNull("toneUri")) null else record.optString("toneUri")
        val snoozeMinutes = record.optInt("snoozeMinutes", 15).coerceIn(1, 60)
        val repeatDaysJson = record.optJSONArray("repeatDays") ?: org.json.JSONArray()
        val repeatDays = (0 until repeatDaysJson.length()).mapNotNull { index -> repeatDaysJson.optInt(index).takeIf { it in 0..6 } }.distinct()
        val baseTriggerAt = record.optLong("baseTriggerAt", triggerAt)
        val alarmIntent = Intent(context, AlarmReceiver::class.java).apply {
            putExtra("alarmId", id)
            putExtra("title", title)
            putExtra("body", body)
            putExtra("toneUri", tone)
            putExtra("snoozeMinutes", snoozeMinutes)
            putExtra("repeatDays", repeatDays.toIntArray())
            putExtra("baseTriggerAt", baseTriggerAt)
            putExtra("wallClockHour", record.optInt("wallClockHour", -1))
            putExtra("wallClockMinute", record.optInt("wallClockMinute", -1))
        }
        val pending = PendingIntent.getBroadcast(
            context, id, alarmIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val showIntent = Intent(context, MainActivity::class.java)
        val showPending = PendingIntent.getActivity(
            context, id + 100000, showIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) return
        manager.setAlarmClock(AlarmManager.AlarmClockInfo(triggerAt, showPending), pending)
    }
}
