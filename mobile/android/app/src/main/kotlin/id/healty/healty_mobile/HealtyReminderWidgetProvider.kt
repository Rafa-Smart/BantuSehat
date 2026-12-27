package id.healty.healty_mobile

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.widget.RemoteViews

class HealtyReminderWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    companion object {
        /** Minta peluncur menambahkan widget ke layar utama (Android 8+); false bila tidak didukung. */
        fun requestPin(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
            val manager = AppWidgetManager.getInstance(context)
            if (!manager.isRequestPinAppWidgetSupported) return false
            return manager.requestPinAppWidget(
                ComponentName(context, HealtyReminderWidgetProvider::class.java), null, null
            )
        }

        private const val PREFS_NAME = "healty_widget_prefs"
        private const val KEY_TITLE = "widget_title"
        private const val KEY_DOSAGE = "widget_dosage"
        private const val KEY_TIME = "widget_time"
        private const val KEY_TYPE = "widget_type"

        fun updateWidgetData(
            context: Context,
            title: String,
            time: String,
            dosage: String?,
            type: String?
        ) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit()
                .putString(KEY_TITLE, title)
                .putString(KEY_TIME, time)
                .putString(KEY_DOSAGE, dosage ?: "Buka BantuSehat untuk instruksi lengkap")
                .putString(KEY_TYPE, type ?: "medication")
                .apply()

            val appWidgetManager = AppWidgetManager.getInstance(context)
            val thisWidget = ComponentName(context, HealtyReminderWidgetProvider::class.java)
            val appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget)
            for (appWidgetId in appWidgetIds) {
                updateAppWidget(context, appWidgetManager, appWidgetId)
            }
        }

        fun updateAppWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val title = prefs.getString(KEY_TITLE, "Belum ada jadwal aktif") ?: "Belum ada jadwal aktif"
            val time = prefs.getString(KEY_TIME, "--:--") ?: "--:--"
            val dosage = prefs.getString(KEY_DOSAGE, "Buka BantuSehat untuk atur jadwal") ?: "Buka BantuSehat untuk atur jadwal"
            val type = prefs.getString(KEY_TYPE, "medication")

            val views = RemoteViews(context.packageName, R.layout.healty_reminder_widget)
            views.setTextViewText(R.id.widget_title, title)
            views.setTextViewText(R.id.widget_dosage, dosage)
            views.setTextViewText(R.id.widget_time, if (time.isNotEmpty()) "$time WIB" else "--:--")
            views.setTextViewText(
                R.id.widget_type_badge,
                if (type == "woundCare") "RAWAT LUKA" else "JADWAL OBAT"
            )

            val intent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                action = "id.healty.mobile.OPEN_REMINDERS"
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                0,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
            )
            views.setOnClickPendingIntent(R.id.widget_container, pendingIntent)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
