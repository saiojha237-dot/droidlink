package com.droidlink.companion

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.BatteryManager
import android.os.Build
import okhttp3.*
import org.json.JSONObject
import java.util.concurrent.TimeUnit

object BridgeClient {
    private val client = OkHttpClient.Builder()
        .pingInterval(15, TimeUnit.SECONDS)
        .build()

    private var webSocket: WebSocket? = null
    var isConnected: Boolean = false
        private set

    var onStatusChange: ((Boolean, String) -> Unit)? = null
    var onReplyRequested: ((conversationKey: String, text: String) -> Unit)? = null

    fun connect(context: Context, wsUrl: String) {
        disconnect()
        val request = Request.Builder().url(wsUrl).build()
        webSocket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                isConnected = true
                onStatusChange?.invoke(true, "Connected to MacBook")
                sendHello(context)
            }

            override fun onMessage(ws: WebSocket, text: String) {
                handleIncoming(context, text)
            }

            override fun onClosing(ws: WebSocket, code: Int, reason: String) {
                isConnected = false
                onStatusChange?.invoke(false, "Disconnected")
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                isConnected = false
                onStatusChange?.invoke(false, "Error: ${t.message}")
            }
        })
    }

    fun disconnect() {
        webSocket?.close(1000, "User disconnected")
        webSocket = null
        isConnected = false
    }

    private fun sendHello(context: Context) {
        val bm = context.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val battery = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        val json = JSONObject().apply {
            put("type", "hello")
            put("deviceName", "${Build.MANUFACTURER} ${Build.MODEL}")
            put("battery", battery)
            put("charging", bm.isCharging)
        }
        webSocket?.send(json.toString())
    }

    fun sendChatNotification(
        app: String,
        packageName: String,
        sender: String,
        text: String,
        conversationKey: String,
        canReply: Boolean
    ) {
        val json = JSONObject().apply {
            put("type", "chat_message")
            put("app", app)
            put("packageName", packageName)
            put("sender", sender)
            put("text", text)
            put("conversationKey", conversationKey)
            put("canReply", canReply)
            put("timestamp", System.currentTimeMillis())
        }
        webSocket?.send(json.toString())
    }

    fun sendClipboard(text: String) {
        val json = JSONObject().apply {
            put("type", "clipboard")
            put("text", text)
            put("timestamp", System.currentTimeMillis())
        }
        webSocket?.send(json.toString())
    }

    private fun handleIncoming(context: Context, raw: String) {
        try {
            val msg = JSONObject(raw)
            when (msg.optString("type")) {
                "reply_message" -> {
                    val key = msg.optString("conversationKey")
                    val replyText = msg.optString("text")
                    onReplyRequested?.invoke(key, replyText)
                }
                "clipboard_sync" -> {
                    val clipText = msg.optString("text")
                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cm.setPrimaryClip(ClipData.newPlainText("DroidLink", clipText))
                }
            }
        } catch (_: Exception) {
        }
    }
}
