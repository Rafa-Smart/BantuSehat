package id.healty.healty_mobile

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/** Delivers reminder notifications without starting the Flutter activity. */
class ReminderAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        when (intent?.action) {
            Intent.ACTION_BOOT_COMPLETED,
            AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            Intent.ACTION_DATE_CHANGED -> rescheduleAll(context)
            ACTION_DELIVER -> {
                val id = intent.getStringExtra(EXTRA_ID) ?: return
                val title = intent.getStringExtra(EXTRA_TITLE) ?: "Pengingat BantuSehat"
                val message = intent.getStringExtra(EXTRA_MESSAGE) ?: "Buka BantuSehat untuk melihat jadwal."
                showNotification(context, id, title, message)
                val stored = findReminder(context, id) ?: return
                schedule(context, stored, after = System.currentTimeMillis())
            }
        }
    }

    companion object {
        const val ACTION_DELIVER = "id.healty.mobile.REMINDER_DELIVER"
        const val PREFS = "healty_reminder_alarm_store"
        const val KEY_REMINDERS = "reminders_json"
        const val EXTRA_ID = "reminder_id"
        const val EXTRA_TITLE = "reminder_title"
        const val EXTRA_MESSAGE = "reminder_message"
        private const val CHANNEL_ID = "healty_reminders_channel"

        fun schedule(context: Context, data: JSONObject, after: Long = System.currentTimeMillis()): Boolean {
            val id = data.optString("id")
            val time = data.optString("time")
            val parts = time.split(":")
            if (id.isBlank() || parts.size != 2) return false
            val hour = parts[0].toIntOrNull() ?: return false
            val minute = parts[1].toIntOrNull() ?: return false
            val start = parseDate(data.optString("start_date")) ?: Calendar.getInstance()
            val end = parseDate(data.optString("end_date"))
            val now = Calendar.getInstance().apply { timeInMillis = after }
            val candidate = (now.clone() as Calendar).apply {
                set(Calendar.HOUR_OF_DAY, hour)
                set(Calendar.MINUTE, minute)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
                if (before(start)) setTimeInMillis(start.timeInMillis)
                set(Calendar.HOUR_OF_DAY, hour)
                set(Calendar.MINUTE, minute)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
                if (timeInMillis <= after) add(Calendar.DAY_OF_YEAR, 1)
            }
            if (end != null) {
                val endExclusive = (end.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, 1) }
                if (!candidate.before(endExclusive)) return false
            }

            val intent = Intent(context, ReminderAlarmReceiver::class.java).apply {
                action = ACTION_DELIVER
                putExtra(EXTRA_ID, id)
                putExtra(EXTRA_TITLE, data.optString("title", "Pengingat BantuSehat"))
                putExtra(EXTRA_MESSAGE, data.optString("message", "Buka BantuSehat untuk detail."))
            }
            val pending = PendingIntent.getBroadcast(
                context,
                id.hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or immutableFlag(),
            )
            val manager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && manager.canScheduleExactAlarms()) {
                manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, candidate.timeInMillis, pending)
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, candidate.timeInMillis, pending)
            } else {
                manager.set(AlarmManager.RTC_WAKEUP, candidate.timeInMillis, pending)
            }
            return true
        }

        fun cancel(context: Context, id: String) {
            val intent = Intent(context, ReminderAlarmReceiver::class.java).apply { action = ACTION_DELIVER }
            val pending = PendingIntent.getBroadcast(
                context,
                id.hashCode(),
                intent,
                PendingIntent.FLAG_NO_CREATE or immutableFlag(),
            )
            if (pending != null) {
                (context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager)?.cancel(pending)
                pending.cancel()
            }
        }

        fun save(context: Context, data: JSONObject): Boolean {
            val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val current = readAll(context)
            val updated = JSONArray()
            for (i in 0 until current.length()) {
                val item = current.optJSONObject(i) ?: continue
                if (item.optString("id") != data.optString("id")) updated.put(item)
            }
            updated.put(data)
            return try {
                prefs.edit().putString(KEY_REMINDERS, NativeReminderCrypto.encrypt(updated.toString())).commit()
            } catch (_: Exception) { false }
        }

        fun remove(context: Context, id: String): Boolean {
            val current = readAll(context)
            val updated = JSONArray()
            for (i in 0 until current.length()) {
                val item = current.optJSONObject(i) ?: continue
                if (item.optString("id") != id) updated.put(item)
            }
            return try {
                context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .edit().putString(KEY_REMINDERS, NativeReminderCrypto.encrypt(updated.toString())).commit()
            } catch (_: Exception) { false }
        }

        private fun rescheduleAll(context: Context) {
            val all = readAll(context)
            for (i in 0 until all.length()) {
                all.optJSONObject(i)?.let { schedule(context, it) }
            }
        }

        private fun findReminder(context: Context, id: String): JSONObject? {
            val all = readAll(context)
            for (i in 0 until all.length()) {
                val item = all.optJSONObject(i) ?: continue
                if (item.optString("id") == id) return item
            }
            return null
        }

        private fun readAll(context: Context): JSONArray {
            return try {
                val preferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                val stored = preferences.getString(KEY_REMINDERS, null) ?: "[]"
                if (stored == "[]") {
                    JSONArray()
                } else {
                    val json = if (stored.trimStart().startsWith("[")) {
                        // Migrate any plaintext schedule registry created by an earlier build.
                        val migrated = NativeReminderCrypto.encrypt(stored)
                        check(preferences.edit().putString(KEY_REMINDERS, migrated).commit())
                        stored
                    } else {
                        NativeReminderCrypto.decrypt(stored)
                    }
                    JSONArray(json)
                }
            } catch (_: Exception) { JSONArray() }
        }

        private fun showNotification(context: Context, id: String, title: String, message: String) {
            if (Build.VERSION.SDK_INT >= 33 &&
                context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) return
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                manager.createNotificationChannel(NotificationChannel(
                    CHANNEL_ID, "Pengingat Obat & Perawatan BantuSehat", NotificationManager.IMPORTANCE_HIGH,
                ))
            }
            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val content = PendingIntent.getActivity(context, id.hashCode(), openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or immutableFlag())
            val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL_ID)
                else @Suppress("DEPRECATION") Notification.Builder(context)
            builder.setContentTitle(title).setContentText(message)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentIntent(content).setAutoCancel(true)
                .setCategory(Notification.CATEGORY_ALARM)
            manager.notify(id.hashCode(), builder.build())
        }

        private fun parseDate(value: String): Calendar? {
            if (value.isBlank()) return null
            return try {
                val date = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { isLenient = false }.parse(value) ?: return null
                Calendar.getInstance().apply { time = date; set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }
            } catch (_: Exception) { null }
        }

        private fun immutableFlag() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
    }
}
