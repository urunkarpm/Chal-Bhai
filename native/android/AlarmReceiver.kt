package com.chalbhai.steps

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val toneString = intent.getStringExtra("toneUri")
        val toneUri = toneString?.let(Uri::parse) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        val ringtone = RingtoneManager.getRingtone(context, toneUri)
        if (ringtone != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) ringtone.isLooping = true
            ringtone.play()
            // Phase 1 test implementation: alarm audio lifecycle, foreground/full-screen presentation,
            // timeout, dismiss/snooze actions, and persistent ringtone ownership are Phase 1 follow-up work.
        }
    }
}
