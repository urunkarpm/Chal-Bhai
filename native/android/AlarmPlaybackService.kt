package com.chalbhai.steps

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class AlarmPlaybackService : Service() {
    private var ringtone: Ringtone? = null
    private val channelId = "chal_bhai_alarms"

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_DISMISS) {
            ringtone?.stop()
            ringtone = null
            sendBroadcast(Intent(ACTION_ALARM_DISMISSED).setPackage(packageName))
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }
        createChannel()
        val alarmId = intent?.getIntExtra("alarmId", 0) ?: 0
        val title = intent?.getStringExtra("title") ?: "Chal bhai, walk ka time!"
        val body = intent?.getStringExtra("body") ?: "Time for a walk."
        val uri = intent?.getStringExtra("toneUri")?.let(Uri::parse)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        val dismissIntent = Intent(this, AlarmPlaybackService::class.java).setAction(ACTION_DISMISS)
        val dismissPending = PendingIntent.getService(
            this, alarmId + 200000, dismissIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val fullScreenIntent = Intent(this, AlarmRingingActivity::class.java)
            .putExtra("alarmId", alarmId).putExtra("title", title).putExtra("body", body)
            .putExtra("toneUri", intent?.getStringExtra("toneUri"))
            .putExtra("snoozeMinutes", intent?.getIntExtra("snoozeMinutes", 15) ?: 15)
            .putExtra("repeatDays", intent?.getIntArrayExtra("repeatDays"))
            .putExtra("baseTriggerAt", intent?.getLongExtra("baseTriggerAt", 0L) ?: 0L)
            .putExtra("wallClockHour", intent?.getIntExtra("wallClockHour", -1) ?: -1)
            .putExtra("wallClockMinute", intent?.getIntExtra("wallClockMinute", -1) ?: -1)
        val fullScreenPending = PendingIntent.getActivity(
            this, alarmId + 300000, fullScreenIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notification: Notification = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(title).setContentText(body)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true).setAutoCancel(false)
            .setFullScreenIntent(fullScreenPending, true)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Dismiss", dismissPending)
            .build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(4101, notification, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else startForeground(4101, notification)
        ringtone?.stop()
        ringtone = RingtoneManager.getRingtone(this, uri)
        ringtone?.let {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) it.isLooping = true
            it.play()
        }
        return START_NOT_STICKY
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(channelId, "Walking alarms", NotificationManager.IMPORTANCE_HIGH)
            channel.description = "User-scheduled reminders to go for a walk"
            channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    override fun onDestroy() {
        ringtone?.stop()
        ringtone = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object { const val ACTION_DISMISS = "com.chalbhai.steps.DISMISS_ALARM"; const val ACTION_ALARM_DISMISSED = "com.chalbhai.steps.ALARM_DISMISSED" }
}
