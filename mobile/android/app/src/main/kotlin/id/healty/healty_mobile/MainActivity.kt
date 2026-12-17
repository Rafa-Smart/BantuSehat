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
    private var exactAlarmPermissionResult: MethodChannel.Result? = null
    private var callPermissionResult: MethodChannel.Result? = null
    private val notificationPermissionRequestCode = 7391
    private val callPermissionRequestCode = 7392

    private val accountVaultKeyPattern = Regex("healty_account_vault_v1(_[A-Za-z0-9-]{1,64})?")

    private fun isAllowedStorageKey(key: String): Boolean =
        key == "access_token" || key == "refresh_token" || key == "expires_at_ms" ||
            accountVaultKeyPattern.matches(key)

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                val requestedKey = call.argument<Any>("key")
                if (requestedKey !is String || !isAllowedStorageKey(requestedKey)) {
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
                        if (notificationPermissionResult != null || exactAlarmPermissionResult != null) {
                            result.success(false)
                        } else if (android.os.Build.VERSION.SDK_INT < 33 ||
                            checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED
                        ) {
                            requestExactAlarmAccess(result)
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
                        val patientId = call.argument<String>("patientId")?.takeIf { it.isNotBlank() } ?: "guest"
                        val profileKey = "ice_profile_json_$patientId"
                        try {
                            val stored = prefs.getString(profileKey, null)
                            val json = when {
                                stored == null -> null
                                stored.trimStart().startsWith("{") -> {
                                    // Migrate the earlier plaintext representation on read.
                                    val encrypted = Base64.encodeToString(encrypt(stored), Base64.NO_WRAP)
                                    if (!prefs.edit().putString(profileKey, encrypted).remove("ice_profile_json").commit()) {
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
                        val patientId = call.argument<String>("patientId")?.takeIf { it.isNotBlank() } ?: "guest"
                        val profileKey = "ice_profile_json_$patientId"
                        val prefs = getSharedPreferences("healty_ice_prefs", android.content.Context.MODE_PRIVATE)
                        if (json.isNullOrBlank()) {
                            result.error("invalid_profile", "Profil ICE kosong.", null)
                        } else {
                            try {
                                val encrypted = Base64.encodeToString(encrypt(json), Base64.NO_WRAP)
                                result.success(prefs.edit().putString(profileKey, encrypted).commit())
                            } catch (_: Exception) {
                                result.error("ice_profile_write_failed", "Profil ICE tidak dapat disimpan dengan aman.", null)
                            }
                        }
                    }
                    else -> result.notImplemented()
                }
            }

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "id.healty.mobile/audio_tone")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "playTone" -> {
                        val freq = (call.argument<Number>("frequencyHz")?.toDouble() ?: 1000.0).coerceIn(125.0, 12000.0)
                        val ear = call.argument<String>("ear") ?: "both"
                        val amp = (call.argument<Number>("amplitude")?.toDouble() ?: 0.15).coerceIn(0.004, 0.38)
                        val durationMs = (call.argument<Number>("durationMs")?.toInt() ?: 800).coerceIn(120, 2000)
                        playPureTone(freq, ear, amp, durationMs)
                        result.success(true)
                    }
                    "playNoise" -> {
                        val ear = call.argument<String>("ear") ?: "both"
                        val amp = (call.argument<Number>("amplitude")?.toDouble() ?: 0.10).coerceIn(0.004, 0.30)
                        val durationMs = (call.argument<Number>("durationMs")?.toInt() ?: 3200).coerceIn(300, 6000)
                        playSpeechShapedNoise(ear, amp, durationMs)
                        result.success(true)
                    }
                    "stopTone" -> {
                        stopPureTone()
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "id.healty.mobile/video_call")
            .setMethodCallHandler { call, result ->
                if (call.method == "requestCallPermissions") {
                    if (callPermissionResult != null) {
                        result.success(false)
                        return@setMethodCallHandler
                    }
                    val needed = arrayOf(
                        android.Manifest.permission.CAMERA,
                        android.Manifest.permission.RECORD_AUDIO,
                    )
                    val missing = needed.filter {
                        checkSelfPermission(it) != android.content.pm.PackageManager.PERMISSION_GRANTED
                    }
                    if (missing.isEmpty()) {
                        result.success(true)
                    } else {
                        callPermissionResult = result
                        requestPermissions(missing.toTypedArray(), callPermissionRequestCode)
                    }
                } else {
                    result.notImplemented()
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
            val permissionResult = notificationPermissionResult
            notificationPermissionResult = null
            if (grantResults.firstOrNull() == android.content.pm.PackageManager.PERMISSION_GRANTED && permissionResult != null) {
                requestExactAlarmAccess(permissionResult)
            } else {
                permissionResult?.success(false)
            }
        } else if (requestCode == callPermissionRequestCode) {
            val permissionResult = callPermissionResult
            callPermissionResult = null
            val granted = grantResults.isNotEmpty() && grantResults.all {
                it == android.content.pm.PackageManager.PERMISSION_GRANTED
            }
            permissionResult?.success(granted)
        }
    }

    private fun requestExactAlarmAccess(result: MethodChannel.Result) {
        if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.S) {
            result.success(true)
            return
        }
        val alarmManager = getSystemService(android.content.Context.ALARM_SERVICE) as android.app.AlarmManager
        if (alarmManager.canScheduleExactAlarms()) {
            result.success(true)
            return
        }
        exactAlarmPermissionResult = result
        try {
            startActivity(
                android.content.Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                    data = android.net.Uri.parse("package:$packageName")
                },
            )
        } catch (_: Exception) {
            exactAlarmPermissionResult = null
            result.success(false)
        }
    }

    override fun onResume() {
        super.onResume()
        val pendingResult = exactAlarmPermissionResult ?: return
        exactAlarmPermissionResult = null
        val allowed = android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.S ||
            (getSystemService(android.content.Context.ALARM_SERVICE) as android.app.AlarmManager).canScheduleExactAlarms()
        pendingResult.success(allowed)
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
        val existing = if (keyStore.containsAlias(keyAlias)) {
            keyStore.getKey(keyAlias, null) as? SecretKey
        } else {
            null
        }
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

    private var activeAudioTrack: android.media.AudioTrack? = null
    private var activeNoiseTrack: android.media.AudioTrack? = null

    private fun stopPureTone() {
        try {
            activeAudioTrack?.stop()
        } catch (_: Exception) {
        }
        try {
            activeAudioTrack?.release()
        } catch (_: Exception) {
        }
        activeAudioTrack = null
        try {
            activeNoiseTrack?.stop()
        } catch (_: Exception) {
        }
        try {
            activeNoiseTrack?.release()
        } catch (_: Exception) {
        }
        activeNoiseTrack = null
    }

    private fun playPureTone(frequencyHz: Double, ear: String, amplitude: Double, durationMs: Int) {
        stopPureTone()
        val sampleRate = 44100
        val numFrames = (sampleRate * durationMs) / 1000
        if (numFrames <= 0) return

        val fadeFrames = (sampleRate * 25) / 1000 // 25ms cosine fade-in/out to prevent clicks
        val pcm = ShortArray(numFrames * 2) // Stereo: L, R interleaved
        val leftGain = if (ear == "right") 0.0 else 1.0
        val rightGain = if (ear == "left") 0.0 else 1.0

        for (i in 0 until numFrames) {
            var env = 1.0
            if (i < fadeFrames) {
                env = 0.5 * (1.0 - kotlin.math.cos(kotlin.math.PI * i / fadeFrames))
            } else if (i > numFrames - fadeFrames) {
                val rem = numFrames - 1 - i
                env = 0.5 * (1.0 - kotlin.math.cos(kotlin.math.PI * rem / fadeFrames))
            }
            val sample = kotlin.math.sin(2.0 * kotlin.math.PI * frequencyHz * i / sampleRate) * amplitude * env
            val s16 = (sample * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
            pcm[i * 2] = (s16 * leftGain).toInt().toShort()
            pcm[i * 2 + 1] = (s16 * rightGain).toInt().toShort()
        }

        val track = android.media.AudioTrack.Builder()
            .setAudioAttributes(
                android.media.AudioAttributes.Builder()
                    .setUsage(android.media.AudioAttributes.USAGE_MEDIA)
                    .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            .setAudioFormat(
                android.media.AudioFormat.Builder()
                    .setEncoding(android.media.AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(android.media.AudioFormat.CHANNEL_OUT_STEREO)
                    .build()
            )
            .setBufferSizeInBytes(pcm.size * 2)
            .setTransferMode(android.media.AudioTrack.MODE_STATIC)
            .build()

        track.write(pcm, 0, pcm.size)
        track.play()
        activeAudioTrack = track
    }

    private fun playSpeechShapedNoise(ear: String, amplitude: Double, durationMs: Int) {
        try {
            activeNoiseTrack?.stop()
            activeNoiseTrack?.release()
        } catch (_: Exception) {
        }
        activeNoiseTrack = null

        val sampleRate = 22050
        val numFrames = (sampleRate * durationMs) / 1000
        if (numFrames <= 0) return

        val fadeFrames = (sampleRate * 80) / 1000
        val pcm = ShortArray(numFrames * 2)
        val leftGain = if (ear == "right") 0.0 else 1.0
        val rightGain = if (ear == "left") 0.0 else 1.0
        val rng = java.util.Random()

        // Paul Kellet pink-noise approximation + gentle speech-band smoothing (300-3500 Hz)
        var b0 = 0.0
        var b1 = 0.0
        var b2 = 0.0
        var prevLp = 0.0
        for (i in 0 until numFrames) {
            val white = rng.nextDouble() * 2.0 - 1.0
            b0 = 0.99765 * b0 + white * 0.0990460
            b1 = 0.96300 * b1 + white * 0.2965164
            b2 = 0.57000 * b2 + white * 1.0526913
            val pink = (b0 + b1 + b2 + white * 0.1848) * 0.18
            prevLp = 0.68 * prevLp + 0.32 * pink

            var env = 1.0
            if (i < fadeFrames) {
                env = 0.5 * (1.0 - kotlin.math.cos(kotlin.math.PI * i / fadeFrames))
            } else if (i > numFrames - fadeFrames) {
                val rem = numFrames - 1 - i
                env = 0.5 * (1.0 - kotlin.math.cos(kotlin.math.PI * rem / fadeFrames))
            }
            val sample = (prevLp * amplitude * env).coerceIn(-0.95, 0.95)
            val s16 = (sample * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
            pcm[i * 2] = (s16 * leftGain).toInt().toShort()
            pcm[i * 2 + 1] = (s16 * rightGain).toInt().toShort()
        }

        val track = android.media.AudioTrack.Builder()
            .setAudioAttributes(
                android.media.AudioAttributes.Builder()
                    .setUsage(android.media.AudioAttributes.USAGE_MEDIA)
                    .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            .setAudioFormat(
                android.media.AudioFormat.Builder()
                    .setEncoding(android.media.AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(android.media.AudioFormat.CHANNEL_OUT_STEREO)
                    .build()
            )
            .setBufferSizeInBytes(pcm.size * 2)
            .setTransferMode(android.media.AudioTrack.MODE_STATIC)
            .build()

        track.write(pcm, 0, pcm.size)
        track.play()
        activeNoiseTrack = track
    }
}
