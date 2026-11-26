package id.healty.healty_mobile

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.nio.ByteBuffer
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class MainActivity : FlutterActivity() {
    private val channelName = "id.healty.mobile/auth_secure_storage"
    private val preferenceName = "healty_auth_secure_storage"
    private val keyAlias = "healty_auth_session_aes"
    private var notificationPermissionResult: MethodChannel.Result? = null
    private val notificationPermissionRequestCode = 7391

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                val requestedKey = call.argument<Any>("key")
                if (requestedKey !is String || requestedKey !in setOf("access_token", "refresh_token", "expires_at_ms")) {
                    result.error("invalid_key", "Invalid secure storage key", null)
                    return@setMethodCallHandler
                }
                val key = requestedKey
                try {
                    val preferences = getSharedPreferences(preferenceName, MODE_PRIVATE)
                    when (call.method) {
                        "read" -> result.success(preferences.getString(key, null)?.let(::decrypt))
                        "write" -> {
                            val value = call.argument<String>("value")
                            if (value == null) {
                                result.error("invalid_value", "Missing secure storage value", null)
                            } else {
                                val stored = Base64.encodeToString(encrypt(value), Base64.NO_WRAP)
                                if (preferences.edit().putString(key, stored).commit()) result.success(null)
                                else result.error("storage_write_failed", "Could not persist secure session", null)
                            }
                        }
                        "delete" -> {
                            if (preferences.edit().remove(key).commit()) result.success(null)
                            else result.error("storage_delete_failed", "Could not clear secure session", null)
                        }
                        else -> result.notImplemented()
                    }
                } catch (_: Exception) {
                    result.error("secure_storage_failed", "Secure session storage is unavailable", null)
                }
            }

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "id.healty.mobile/reminders")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "requestNotificationPermission" -> {
                        if (android.os.Build.VERSION.SDK_INT < 33 ||
                            checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED
                        ) {
                            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
                                val alarmManager = getSystemService(android.content.Context.ALARM_SERVICE) as android.app.AlarmManager
                                if (!alarmManager.canScheduleExactAlarms()) {
                                    try {
                                        startActivity(
                                            android.content.Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                                                data = android.net.Uri.parse("package:$packageName")
                                            },
                                        )
                                    } catch (_: Exception) { }
                                    result.success(false)
                                } else {
                                    result.success(true)
                                }
                            } else {
                                result.success(true)
                            }
                        } else if (notificationPermissionResult != null) {
                            result.success(false)
                        } else {
                            notificationPermissionResult = result
                            requestPermissions(
                                arrayOf(android.Manifest.permission.POST_NOTIFICATIONS),
                                notificationPermissionRequestCode,
                            )
                        }
                    }
                    "scheduleExactAlarm" -> {
                        val reminderId = call.argument<String>("reminderId") ?: ""
                        val title = call.argument<String>("title") ?: "Pengingat BantuSehat"
                        val time = call.argument<String>("time") ?: ""
                        val message = call.argument<String>("message") ?: ""
                        val startDate = call.argument<String>("startDate") ?: ""
                        val endDate = call.argument<String>("endDate") ?: ""
                        val scheduled = scheduleExactAlarmNative(reminderId, title, time, message, startDate, endDate)
                        result.success(scheduled)
                    }
                    "cancelAlarm" -> {
                        val reminderId = call.argument<String>("reminderId") ?: ""
                        val cancelled = cancelExactAlarmNative(reminderId)
                        result.success(cancelled)
                    }
                    "showNotification" -> {
                        val reminderId = call.argument<String>("reminderId") ?: ""
                        val title = call.argument<String>("title") ?: "Pengingat BantuSehat"
                        val message = call.argument<String>("message") ?: ""
                        val shown = showNotificationNative(reminderId, title, message)
                        result.success(shown)
                    }
                    "updateWidget" -> {
                        val title = call.argument<String>("title") ?: "Belum ada jadwal aktif"
                        val time = call.argument<String>("time") ?: "--:--"
                        val dosage = call.argument<String>("dosage")
                        val type = call.argument<String>("type")
                        HealtyReminderWidgetProvider.updateWidgetData(this@MainActivity, title, time, dosage, type)
                        result.success(true)
                    }
                    "checkOpenRemindersAction" -> {
                        val triggered = openRemindersTriggered || (intent?.action == "id.healty.mobile.OPEN_REMINDERS")
                        openRemindersTriggered = false
                        result.success(triggered)
                    }
                    else -> result.notImplemented()
                }
            }

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "id.healty.mobile/emergency")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "checkEmergencyAction" -> {
                        val triggered = emergencyTriggered || (intent?.action == "id.healty.mobile.EMERGENCY_SOS") || (intent?.getBooleanExtra("action_emergency_sos", false) == true)
                        emergencyTriggered = false
                        result.success(triggered)
                    }
                    "dialEmergency119" -> {
                        try {
                            val dialIntent = android.content.Intent(android.content.Intent.ACTION_DIAL).apply {
                                data = android.net.Uri.parse("tel:119")
                                flags = android.content.Intent.FLAG_ACTIVITY_NEW_TASK
                            }
                            startActivity(dialIntent)
                            result.success(true)
                        } catch (_: Exception) {
                            result.success(false)
                        }
                    }
                    "getIceProfile" -> {
                        val prefs = getSharedPreferences("healty_ice_prefs", android.content.Context.MODE_PRIVATE)
                        try {
                            val stored = prefs.getString("ice_profile_json", null)
                            val json = when {
                                stored == null -> null
                                stored.trimStart().startsWith("{") -> {
                                    // Migrate the earlier plaintext representation on read.
                                    val encrypted = Base64.encodeToString(encrypt(stored), Base64.NO_WRAP)
                                    if (!prefs.edit().putString("ice_profile_json", encrypted).commit()) {
                                        throw IllegalStateException("Could not migrate ICE profile storage")
                                    }
                                    stored
                                }
                                else -> decrypt(stored)
                            }
                            result.success(json)
                        } catch (_: Exception) {
                            result.error("ice_profile_read_failed", "Data ICE tidak dapat dibuka dengan aman.", null)
                        }
                    }
                    "saveIceProfile" -> {
                        val json = call.argument<String>("profileJson")
                        val prefs = getSharedPreferences("healty_ice_prefs", android.content.Context.MODE_PRIVATE)
                        if (json.isNullOrBlank()) {
                            result.error("invalid_profile", "Profil ICE kosong.", null)
                        } else {
                            try {
                                val encrypted = Base64.encodeToString(encrypt(json), Base64.NO_WRAP)
                                result.success(prefs.edit().putString("ice_profile_json", encrypted).commit())
                            } catch (_: Exception) {
                                result.error("ice_profile_write_failed", "Profil ICE tidak dapat disimpan dengan aman.", null)
                            }
                        }
                    }
                    else -> result.notImplemented()
                }
            }
    }

    private var emergencyTriggered = false
    private var openRemindersTriggered = false

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == notificationPermissionRequestCode) {
            notificationPermissionResult?.success(
                grantResults.firstOrNull() == android.content.pm.PackageManager.PERMISSION_GRANTED,
            )
            notificationPermissionResult = null
        }
    }

    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        super.onCreate(savedInstanceState)
        if (intent?.action == "id.healty.mobile.EMERGENCY_SOS" || intent?.getBooleanExtra("action_emergency_sos", false) == true) {
            emergencyTriggered = true
        }
        if (intent?.action == "id.healty.mobile.OPEN_REMINDERS") {
            openRemindersTriggered = true
        }
    }

    override fun onNewIntent(intent: android.content.Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.action == "id.healty.mobile.EMERGENCY_SOS" || intent.getBooleanExtra("action_emergency_sos", false)) {
            emergencyTriggered = true
        }
        if (intent.action == "id.healty.mobile.OPEN_REMINDERS") {
            openRemindersTriggered = true
        }
    }

    private val reminderChannelId = "healty_reminders_channel"

    private fun ensureNotificationChannel() {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            val name = "Pengingat Obat & Perawatan BantuSehat"
            val descriptionText = "Notifikasi interaktif jadwal obat dan rawat luka"
            val importance = android.app.NotificationManager.IMPORTANCE_HIGH
            val channel = android.app.NotificationChannel(reminderChannelId, name, importance).apply {
                description = descriptionText
                enableVibration(true)
            }
            val notificationManager: android.app.NotificationManager =
                getSystemService(android.content.Context.NOTIFICATION_SERVICE) as android.app.NotificationManager
            notificationManager.createNotificationChannel(channel)
        }
    }

    private fun scheduleExactAlarmNative(
        reminderId: String,
        title: String,
        time: String,
        message: String,
        startDate: String,
        endDate: String,
    ): Boolean {
        val record = org.json.JSONObject().apply {
            put("id", reminderId)
            put("title", title)
            put("time", time)
            put("message", message)
            put("start_date", startDate)
            put("end_date", endDate)
        }
        return try {
            val scheduled = ReminderAlarmReceiver.schedule(this, record)
            if (!scheduled) {
                false
            } else if (!ReminderAlarmReceiver.save(this, record)) {
                ReminderAlarmReceiver.cancel(this, reminderId)
                false
            } else {
                true
            }
        } catch (_: Exception) { false }
    }

    private fun cancelExactAlarmNative(reminderId: String): Boolean {
        return try {
            ReminderAlarmReceiver.cancel(this, reminderId)
            ReminderAlarmReceiver.remove(this, reminderId)
        } catch (_: Exception) { false }
    }

    private fun showNotificationNative(reminderId: String, title: String, message: String): Boolean {
        try {
            ensureNotificationChannel()
            val notificationManager = getSystemService(android.content.Context.NOTIFICATION_SERVICE) as? android.app.NotificationManager ?: return false
            val intent = android.content.Intent(this, MainActivity::class.java).apply {
                flags = android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP or android.content.Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("reminder_id", reminderId)
            }
            val pendingIntent = android.app.PendingIntent.getActivity(
                this,
                reminderId.hashCode(),
                intent,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT or (if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) android.app.PendingIntent.FLAG_IMMUTABLE else 0)
            )

            val builder = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                android.app.Notification.Builder(this, reminderChannelId)
            } else {
                @Suppress("DEPRECATION")
                android.app.Notification.Builder(this)
            }

            builder.setContentTitle(title)
                .setContentText(message)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentIntent(pendingIntent)
                .setAutoCancel(true)

            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.LOLLIPOP) {
                builder.setCategory(android.app.Notification.CATEGORY_ALARM)
                builder.setPriority(android.app.Notification.PRIORITY_HIGH)
            }

            notificationManager.notify(reminderId.hashCode(), builder.build())
            return true
        } catch (_: Exception) {
            return false
        }
    }

    private fun getSecretKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = keyStore.getKey(keyAlias, null) as? SecretKey
        if (existing != null) return existing
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(
                keyAlias,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build(),
        )
        return generator.generateKey()
    }

    private fun encrypt(value: String): ByteArray {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getSecretKey())
        val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        return ByteBuffer.allocate(1 + cipher.iv.size + encrypted.size)
            .put(cipher.iv.size.toByte())
            .put(cipher.iv)
            .put(encrypted)
            .array()
    }

    private fun decrypt(value: String): String {
        val bytes = Base64.decode(value, Base64.NO_WRAP)
        val buffer = ByteBuffer.wrap(bytes)
        val ivSize = buffer.get().toInt() and 0xff
        require(ivSize in 12..16 && buffer.remaining() > ivSize)
        val iv = ByteArray(ivSize).also { buffer.get(it) }
        val encrypted = ByteArray(buffer.remaining()).also { buffer.get(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, getSecretKey(), GCMParameterSpec(128, iv))
        return String(cipher.doFinal(encrypted), Charsets.UTF_8)
    }
}
