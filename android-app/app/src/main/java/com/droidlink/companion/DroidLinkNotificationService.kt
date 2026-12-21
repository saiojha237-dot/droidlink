package com.droidlink.companion

import android.app.Notification
import android.app.RemoteInput
import android.content.Intent
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.util.concurrent.ConcurrentHashMap

class DroidLinkNotificationService : NotificationListenerService() {

    private val replyActions = ConcurrentHashMap<String, Pair<Notification.Action, RemoteInput>>()

    private val chatPackages = mapOf(
        "com.whatsapp" to "WhatsApp",
        "com.google.android.apps.messaging" to "Messages",
        "org.telegram.messenger" to "Telegram",
        "com.Slack" to "Slack",
        "com.discord" to "Discord",
        "com.instagram.android" to "Instagram",
        "org.thoughtcrime.securesms" to "Signal"
    )

    override fun onListenerConnected() {
        super.onListenerConnected()
        BridgeClient.onReplyRequested = { conversationKey, text ->
            sendReplyToNotification(conversationKey, text)
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val pkg = sbn.packageName ?: return
        val appName = chatPackages[pkg] ?: return
        val notification = sbn.notification ?: return
        val extras = notification.extras ?: return

        val sender = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: return
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: return
        val conversationKey = "$appName:$sender"

        var canReply = false
        notification.actions?.forEach { action ->
            val remoteInput = action.remoteInputs?.firstOrNull()
            if (remoteInput != null && action.actionIntent != null) {
                replyActions[conversationKey] = Pair(action, remoteInput)
                canReply = true
            }
        }

        BridgeClient.sendChatNotification(
            app = appName,
            packageName = pkg,
            sender = sender,
            text = text,
            conversationKey = conversationKey,
            canReply = canReply
        )
    }

    private fun sendReplyToNotification(conversationKey: String, replyText: String) {
        val entry = replyActions[conversationKey] ?: return
        val (action, remoteInput) = entry

        val intent = Intent()
        val bundle = Bundle().apply {
            putCharSequence(remoteInput.resultKey, replyText)
        }
        RemoteInput.addResultsToIntent(arrayOf(remoteInput), intent, bundle)
        try {
            action.actionIntent.send(this, 0, intent)
        } catch (_: Exception) {
        }
    }
}
