package com.chalbhai.steps

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.contracts.HealthPermissionsRequestContract
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.annotation.ActivityCallback
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.ZoneId
import java.time.ZonedDateTime

@CapacitorPlugin(name = "HealthConnect")
class HealthConnectPlugin : Plugin() {
    private val readStepsPermission = HealthPermission.getReadPermission(StepsRecord::class)

    @PluginMethod
    fun getStatus(call: PluginCall) {
        val status = HealthConnectClient.getSdkStatus(context)
        val result = JSObject()
        result.put("available", status == HealthConnectClient.SDK_AVAILABLE)
        result.put("needsUpdate", status == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED)
        if (status != HealthConnectClient.SDK_AVAILABLE) {
            result.put("permissionGranted", false)
            call.resolve(result)
            return
        }
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val granted = HealthConnectClient.getOrCreate(context).permissionController
                    .getGrantedPermissions().contains(readStepsPermission)
                result.put("permissionGranted", granted)
                call.resolve(result)
            } catch (error: Exception) {
                call.reject("Unable to check Health Connect permission: ${error.localizedMessage}", error)
            }
        }
    }

    @PluginMethod
    fun requestStepsPermission(call: PluginCall) {
        val status = HealthConnectClient.getSdkStatus(context)
        if (status != HealthConnectClient.SDK_AVAILABLE) {
            call.reject(if (status == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED)
                "Health Connect needs an update." else "Health Connect is not available on this device.")
            return
        }
        val intent = HealthPermissionsRequestContract().createIntent(context, setOf(readStepsPermission))
        startActivityForResult(call, intent, "onStepsPermissionResult")
    }

    @ActivityCallback
    private fun onStepsPermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        try {
            val granted = HealthPermissionsRequestContract().parseResult(result.resultCode, result.data)
                .contains(readStepsPermission)
            val response = JSObject()
            response.put("permissionGranted", granted)
            call.resolve(response)
        } catch (error: Exception) {
            call.reject("Unable to read Health Connect permission result.", error)
        }
    }

    @PluginMethod
    fun getTodaySteps(call: PluginCall) {
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val granted = client.permissionController.getGrantedPermissions().contains(readStepsPermission)
                if (!granted) {
                    call.reject("Health Connect step permission has not been granted.")
                    return@launch
                }
                val zone = ZoneId.systemDefault()
                val now = ZonedDateTime.now(zone).toInstant()
                val startOfDay = ZonedDateTime.now(zone).toLocalDate().atStartOfDay(zone).toInstant()
                val aggregate = client.aggregate(
                    AggregateRequest(
                        metrics = setOf(StepsRecord.COUNT_TOTAL),
                        timeRangeFilter = TimeRangeFilter.between(startOfDay, now)
                    )
                )
                val steps = (aggregate[StepsRecord.COUNT_TOTAL] ?: 0L).coerceAtLeast(0L)
                val response = JSObject()
                response.put("steps", steps)
                response.put("date", ZonedDateTime.now(zone).toLocalDate().toString())
                response.put("source", "health-connect-aggregate")
                response.put("updatedAt", System.currentTimeMillis())
                call.resolve(response)
            } catch (error: Exception) {
                call.reject("Unable to read today's steps from Health Connect: ${error.localizedMessage}", error)
            }
        }
    }
}
