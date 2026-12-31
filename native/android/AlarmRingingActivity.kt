package com.chalbhai.steps

import android.app.Activity
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.BroadcastReceiver
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

class AlarmRingingActivity : Activity() {
    private var alarmIntent: Intent? = null
    private val dismissedReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) { finish() }
    }
    private var receiverRegistered = false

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
        val filter = IntentFilter(AlarmPlaybackService.ACTION_ALARM_DISMISSED)
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(dismissedReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("DEPRECATION")
            registerReceiver(dismissedReceiver, filter)
        }
        receiverRegistered = true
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
            text = "Chal"; setOnClickListener { startWalk() }
        })
        layout.addView(Button(this).apply {
            text = "Baad mein"; setOnClickListener { snoozeAlarm() }
        })
        setContentView(layout)
    }

    override fun onDestroy() {
        if (receiverRegistered) {
            runCatching { unregisterReceiver(dismissedReceiver) }
            receiverRegistered = false
        }
        super.onDestroy()
    }

    private fun dismissAlarm() {
        stopService(Intent(this, AlarmPlaybackService::class.java))
        finish()
    }

    private fun startWalk() {
        getSharedPreferences("chal_bhai_settings", Context.MODE_PRIVATE)
            .edit().putBoolean("pendingStartWalk", true).apply()
        stopService(Intent(this, AlarmPlaybackService::class.java))
        val launch = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("startWalkFromAlarm", true)
        }
        startActivity(launch)
        finish()
    }

    private fun snoozeAlarm() {
        val source = alarmIntent ?: intent
        val id = source.getIntExtra("alarmId", 0)
        val snoozeMinutes = source.getIntExtra("snoozeMinutes", 15).coerceIn(1, 60)
        val at = System.currentTimeMillis() + snoozeMinutes * 60 * 1000L
        val manager = getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) {
            Toast.makeText(this, "Allow exact alarms in Android settings before snoozing.", Toast.LENGTH_LONG).show()
            return
        }
        AlarmStore.schedule(
            this,
            id,
            at,
            source.getStringExtra("title") ?: "Chal bhai, walk ka time!",
            source.getStringExtra("body") ?: "Time for a walk.",
            source.getStringExtra("toneUri"),
            snoozeMinutes,
            source.getIntArrayExtra("repeatDays")?.toList().orEmpty(),
            source.getLongExtra("baseTriggerAt", at),
            source.getIntExtra("wallClockHour", -1).takeIf { it in 0..23 },
            source.getIntExtra("wallClockMinute", -1).takeIf { it in 0..59 }
        )
        dismissAlarm()
    }
}
