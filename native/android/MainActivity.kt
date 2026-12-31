package com.chalbhai.steps

import android.content.Intent
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getBooleanExtra("startWalkFromAlarm", false)) {
            bridge?.triggerWindowJSEvent("chalbhai:alarm-start-walk")
        }
    }

    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        registerPlugin(AlarmPlugin::class.java)
        registerPlugin(HealthConnectPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
