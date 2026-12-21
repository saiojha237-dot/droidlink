package com.droidlink.companion

import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    private lateinit var statusText: TextView
    private lateinit var wsUrlInput: EditText

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        statusText = findViewById(R.id.statusText)
        wsUrlInput = findViewById(R.id.wsUrlInput)

        val connectBtn = findViewById<Button>(R.id.connectBtn)
        val permissionBtn = findViewById<Button>(R.id.permissionBtn)
        val syncClipBtn = findViewById<Button>(R.id.syncClipBtn)

        BridgeClient.onStatusChange = { _, msg ->
            runOnUiThread { statusText.text = "Status: $msg" }
        }

        connectBtn.setOnClickListener {
            val url = wsUrlInput.text.toString().trim()
            if (url.isNotEmpty()) {
                BridgeClient.connect(applicationContext, url)
            }
        }

        permissionBtn.setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }

        syncClipBtn.setOnClickListener {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val clip = cm.primaryClip?.getItemAt(0)?.text?.toString()
            if (!clip.isNullOrEmpty()) {
                BridgeClient.sendClipboard(clip)
            }
        }
    }
}
