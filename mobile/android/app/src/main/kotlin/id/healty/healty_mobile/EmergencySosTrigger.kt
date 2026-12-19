package id.healty.healty_mobile

import java.util.concurrent.atomic.AtomicBoolean

/**
 * In-process SOS request flag.
 *
 * MainActivity is exported (launcher and deep links need that), so any app on
 * the device can send it an intent. An intent extra or action cannot tell our
 * Quick Settings tile apart from a forged one. This flag lives in memory of the
 * app's own process, so only code running inside BantuSehat can set it.
 */
object EmergencySosTrigger {
    private val pending = AtomicBoolean(false)

    fun request() {
        pending.set(true)
    }

    /** Returns true once per request, then clears the flag. */
    fun consume(): Boolean = pending.getAndSet(false)
}
