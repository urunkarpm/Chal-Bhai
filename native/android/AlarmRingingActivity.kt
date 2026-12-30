package com.chalbhai.steps

import android.app.Activity
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class AlarmRingingActivity : Activity() {
    private var alarmIntent: Intent? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        alarmIntent = intent
        val title = intent.getStringExtra("title") ?: "Chal bhai, walk ka time!"
        val body = intent.getStringExtra("body") ?: "Time for a walk."
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(40, 48, 40, 48)
            setBackgroundColor(android.graphics.Color.rgb(7, 9, 15))
        }
        layout.addView(TextView(this).apply {
            text = title; textSize = 28f; setTextColor(android.graphics.Color.WHITE); gravity = Gravity.CENTER
        })
        layout.addView(TextView(this).apply {
            text = body; textSize = 16f; setTextColor(android.graphics.Color.LTGRAY); gravity = Gravity.CENTER
            setPadding(0, 20, 0, 32)
        })
        layout.addView(Button(this).apply {
            text = "Chal"; setOnClickListener { dismissAlarm() }
        })
        layout.addView(Button(this).apply {
            text = "Baad mein"; setOnClickListener { snoozeAlarm() }
        })
        setContentView(layout)
    }

    private fun dismissAlarm() {
        stopService(Intent(this, AlarmPlaybackService::class.java))
        finish()
    }

    private fun snoozeAlarm() {
        val source = alarmIntent ?: intent
        val id = source.getIntExtra("alarmId", 0)
        val next = Intent(this, AlarmReceiver::class.java).apply {
            putExtra("alarmId", id)
            putExtra("title", source.getStringExtra("title") ?: "Chal bhai, walk ka time!")
            putExtra("body", source.getStringExtra("body") ?: "Time for a walk.")
            putExtra("toneUri", source.getStringExtra("toneUri"))
        }
        val pending = PendingIntent.getBroadcast(
            this, id, next,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val show = PendingIntent.getActivity(
            this, id + 100000, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val at = System.currentTimeMillis() + 15 * 60 * 1000L
        val manager = getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) {
            dismissAlarm()
            return
        }
        manager.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), pending)
        dismissAlarm()
    }
}
