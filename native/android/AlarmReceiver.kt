package com.chalbhai.steps

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        AlarmStore.onAlarmTriggered(context, intent)
        val serviceIntent = Intent(context, AlarmPlaybackService::class.java).apply {
            putExtra("alarmId", intent.getIntExtra("alarmId", 0))
            putExtra("title", intent.getStringExtra("title") ?: "Chal bhai, walk ka time!")
            putExtra("body", intent.getStringExtra("body") ?: "Time for a walk.")
            putExtra("toneUri", intent.getStringExtra("toneUri"))
            putExtra("snoozeMinutes", intent.getIntExtra("snoozeMinutes", 15))
            putExtra("repeatDays", intent.getIntArrayExtra("repeatDays"))
            putExtra("baseTriggerAt", intent.getLongExtra("baseTriggerAt", 0L))
            putExtra("wallClockHour", intent.getIntExtra("wallClockHour", -1))
            putExtra("wallClockMinute", intent.getIntExtra("wallClockMinute", -1))
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(serviceIntent)
        else context.startService(serviceIntent)
    }
}
