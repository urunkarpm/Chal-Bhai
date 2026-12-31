package com.chalbhai.steps

import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "Alarm")
class AlarmPlugin : Plugin() {
    @PluginMethod
    fun getAlarmPermission(call: PluginCall) {
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms()
        call.resolve(JSObject().put("granted", granted).put("canRequest", Build.VERSION.SDK_INT >= Build.VERSION_CODES.S))
    }

    @PluginMethod
    fun openAlarmPermissionSettings(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                data = Uri.parse("package:${context.packageName}")
            }
            startActivityForResult(call, intent, "alarmPermissionResult")
        } else call.resolve(JSObject().put("granted", true))
    }

    @ActivityCallback
    private fun alarmPermissionResult(call: PluginCall, result: androidx.activity.result.ActivityResult) {
        if (call == null) return
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        call.resolve(JSObject().put("granted", Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms()))
        AlarmStore.rescheduleAll(context)
    }

    @PluginMethod
    fun pickTone(call: PluginCall) {
        val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
            putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM)
            putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Choose your Chal Bhai alarm tone")
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
            val current = context.getSharedPreferences("chal_bhai_settings", Context.MODE_PRIVATE)
                .getString("toneUri", null)
            if (current != null) putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, Uri.parse(current))
        }
        startActivityForResult(call, intent, "tonePickerResult")
    }

    @ActivityCallback
    private fun tonePickerResult(call: PluginCall, result: androidx.activity.result.ActivityResult) {
        if (call == null) return
        val uri = if (result.resultCode == android.app.Activity.RESULT_OK) {
            if (Build.VERSION.SDK_INT >= 33) {
                result.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                result.data?.getParcelableExtra<Uri>(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
            }
        } else null
        val response = JSObject()
        if (uri != null) {
            context.getSharedPreferences("chal_bhai_settings", Context.MODE_PRIVATE)
                .edit().putString("toneUri", uri.toString()).apply()
            response.put("uri", uri.toString())
            response.put("title", RingtoneManager.getRingtone(context, uri)?.getTitle(context) ?: "Selected tone")
        } else {
            val saved = context.getSharedPreferences("chal_bhai_settings", Context.MODE_PRIVATE)
                .getString("toneUri", null)
            if (saved != null) response.put("uri", saved)
        }
        call.resolve(response)
    }

    @PluginMethod
    fun consumeStartWalkRequest(call: PluginCall) {
        val prefs = context.getSharedPreferences("chal_bhai_settings", Context.MODE_PRIVATE)
        val pending = prefs.getBoolean("pendingStartWalk", false)
        if (pending) prefs.edit().putBoolean("pendingStartWalk", false).apply()
        call.resolve(JSObject().put("pending", pending))
    }

    @PluginMethod
    fun schedule(call: PluginCall) {
        val id = call.getInt("id") ?: run { call.reject("Missing alarm id"); return }
        val triggerAt = call.getLong("triggerAt") ?: run { call.reject("Missing triggerAt"); return }
        if (id !in 1..999999) {
            call.reject("Alarm ID must be between 1 and 999999")
            return
        }
        if (triggerAt <= System.currentTimeMillis()) {
            call.reject("Alarm time must be in the future")
            return
        }
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) {
            call.reject("Exact alarm permission is not granted")
            return
        }
        val title = call.getString("title") ?: "Chal bhai, walk ka time!"
        val body = call.getString("body") ?: "Time for a walk."
        val tone = call.getString("toneUri") ?: context.getSharedPreferences("chal_bhai_settings", Context.MODE_PRIVATE)
            .getString("toneUri", null)
        val snoozeMinutes = (call.getInt("snoozeMinutes") ?: 15).coerceIn(1, 60)
        val repeatArray = call.getArray("repeatDays")
        val repeatDays = repeatArray?.let { array ->
            (0 until array.length()).mapNotNull { index -> runCatching { array.getInt(index) }.getOrNull() }
        }?.filter { it in 0..6 }?.distinct() ?: emptyList()
        try {
            AlarmStore.schedule(context, id, triggerAt, title, body, tone, snoozeMinutes, repeatDays, triggerAt)
            call.resolve()
        } catch (error: Exception) {
            call.reject("Could not schedule alarm: ${error.message}")
        }
    }

    @PluginMethod
    fun cancel(call: PluginCall) {
        val id = call.getInt("id") ?: run { call.reject("Missing alarm id"); return }
        if (id !in 1..999999) {
            call.reject("Alarm ID must be between 1 and 999999")
            return
        }
        AlarmStore.cancel(context, id)
        call.resolve()
    }
}
