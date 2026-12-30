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
        } else call.resolve()
    }

    @ActivityCallback
    private fun alarmPermissionResult(call: PluginCall, result: androidx.activity.result.ActivityResult) {
        if (call == null) return
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        call.resolve(JSObject().put("granted", Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms()))
    }

    @PluginMethod
    fun pickTone(call: PluginCall) {
        val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
            putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM)
            putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Choose your Chal Bhai alarm tone")
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
        }
        startActivityForResult(call, intent, "tonePickerResult")
    }

    @ActivityCallback
    private fun tonePickerResult(call: PluginCall, result: androidx.activity.result.ActivityResult) {
        if (call == null) return
        val uri = result.data?.getParcelableExtra<Uri>(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
        val response = JSObject()
        if (uri != null) {
            response.put("uri", uri.toString())
            response.put("title", RingtoneManager.getRingtone(context, uri)?.getTitle(context) ?: "Selected tone")
        }
        call.resolve(response)
    }

    @PluginMethod
    fun schedule(call: PluginCall) {
        val id = call.getInt("id") ?: run { call.reject("Missing alarm id"); return }
        val triggerAt = call.getLong("triggerAt") ?: run { call.reject("Missing triggerAt"); return }
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) {
            call.reject("Exact alarm permission is not granted")
            return
        }
        val intent = Intent(context, AlarmReceiver::class.java).apply {
            putExtra("alarmId", id)
            putExtra("title", call.getString("title") ?: "Chal bhai, walk ka time!")
            putExtra("body", call.getString("body") ?: "Time for a walk.")
            putExtra("toneUri", call.getString("toneUri"))
        }
        val pending = android.app.PendingIntent.getBroadcast(
            context, id, intent,
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE
        )
        val showIntent = Intent(context, MainActivity::class.java)
        val showPending = android.app.PendingIntent.getActivity(
            context, id + 100000, showIntent,
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE
        )
        manager.setAlarmClock(AlarmManager.AlarmClockInfo(triggerAt, showPending), pending)
        call.resolve()
    }

    @PluginMethod
    fun cancel(call: PluginCall) {
        val id = call.getInt("id") ?: run { call.reject("Missing alarm id"); return }
        val intent = Intent(context, AlarmReceiver::class.java)
        val pending = android.app.PendingIntent.getBroadcast(
            context, id, intent,
            android.app.PendingIntent.FLAG_NO_CREATE or android.app.PendingIntent.FLAG_IMMUTABLE
        )
        if (pending != null) {
            (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pending)
            pending.cancel()
        }
        call.resolve()
    }
}
