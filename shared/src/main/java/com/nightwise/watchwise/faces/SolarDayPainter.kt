package com.nightwise.watchwise.faces

import android.content.res.AssetManager
import android.graphics.Paint
import android.graphics.RectF
import java.time.ZonedDateTime

/**
 * Solar Day — a 24-hour ring, noon at the top, with daylight hours in the accent and a sun or
 * moon travelling round it. On the watch the forecast says which hours are light and a
 * complication gives sunrise or sunset; previews use 06:00-18:00. Ambient: the time, date and
 * a dim marker.
 *
 * Mirrors solar_day() in tools/gen_more_faces.py, which also writes the pictures.
 */
class SolarDayPainter(assets: AssetManager) : PicturePainter(assets, "solarday") {

    private val light = grotesk(300)
    private val semi = grotesk(600)
    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = WIDTH
    }
    private val oval = RectF(CENTRE - RADIUS, CENTRE - RADIUS, CENTRE + RADIUS, CENTRE + RADIUS)

    override fun paint(time: ZonedDateTime, data: FaceData, accent: Int, ambient: Boolean) {
        val daylight = time.hour in 6..17
        if (!ambient) {
            for (hour in 0..23) {
                ring.color = if (hour in 6..17) accent else NIGHT
                // Canvas angles start at 3 o'clock.
                canvas.drawArc(oval, hour * 15f + 180f + 0.9f - 90f, 13.2f, false, ring)
            }
            for ((hour, label) in LABELS) {
                val angle = Math.toRadians(hour * 15.0 + 180.0)
                words(label, CENTRE + (177 * Math.sin(angle)).toFloat(),
                    CENTRE - (177 * Math.cos(angle)).toFloat() + 4.5f, 13f, semi, TICK)
            }
        }
        picture(if (daylight) "marker_sun" else "marker_moon",
            angle = (time.hour + time.minute / 60f) * 15f + 180f, alpha = if (ambient) 110 else 255)
        words("${time.dayShort()} ${time.dayOfMonth} ${time.monthShort()}", CENTRE, 146f, 15f, semi, GREY,
            if (ambient) 170 else 255, spacing = 0.2f)
        val hour = time.displayHour(data.is24Hour)
        val clock = "${if (data.is24Hour) hour.pad2() else "$hour"}:${time.minute.pad2()}"
        words(clock, CENTRE, 245f, 84f, light, WHITE, if (ambient) 230 else 255)
        if (!ambient) {
            words(if (daylight) "DAYLIGHT" else "NIGHT", CENTRE, 282f, 13f, semi, accent, spacing = 0.35f)
        }
    }

    private companion object {
        const val RADIUS = 205f
        const val WIDTH = 14f
        const val WHITE = 0xFFFFFFFF.toInt()
        const val GREY = 0xFF9A9A9A.toInt()
        const val TICK = 0xFF6A6A6A.toInt()
        const val NIGHT = 0xFF1B2747.toInt()
        val LABELS = listOf(12 to "12", 18 to "18", 0 to "00", 6 to "06")
    }
}
