package com.chalbhai.steps

import android.app.AlarmManager
import android.app.PendingIntent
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
        snoozeMinutes: Int = 15
    ) {
        val record = JSONObject()
            .put("id", id)
            .put("triggerAt", triggerAt)
            .put("title", title)
            .put("body", body)
            .put("toneUri", toneUri ?: JSONObject.NULL)
            .put("snoozeMinutes", snoozeMinutes.coerceIn(1, 60))
        prefs(context).edit().putString(id.toString(), record.toString()).apply()
        scheduleStored(context, record)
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
                    if (record.optLong("triggerAt") > System.currentTimeMillis()) {
                        scheduleStored(context, record)
                    } else {
                        prefs(context).edit().remove(record.optInt("id").toString()).apply()
                    }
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
        val alarmIntent = Intent(context, AlarmReceiver::class.java).apply {
            putExtra("alarmId", id)
            putExtra("title", title)
            putExtra("body", body)
            putExtra("toneUri", tone)
            putExtra("snoozeMinutes", snoozeMinutes)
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
