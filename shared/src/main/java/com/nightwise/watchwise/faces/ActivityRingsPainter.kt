package com.nightwise.watchwise.faces

import android.content.res.AssetManager
import android.graphics.Paint
import android.graphics.RectF
import java.time.ZonedDateTime

/**
 * Activity Rings — glowing rings for steps, heart rate and battery around the time, with the
 * same numbers under it. The accent picks a set of three colours. Ambient: thin dim rings, the
 * time and date.
 *
 * Mirrors activity_rings() in tools/gen_more_faces.py.
 */
class ActivityRingsPainter(assets: AssetManager) : PicturePainter(assets, "activityrings") {

    private val light = grotesk(300)
    private val bold = grotesk(700)
    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }

    override fun paint(time: ZonedDateTime, data: FaceData, accent: Int, ambient: Boolean) {
        // The accent is the first colour of its set.
        val colors = SETS.firstOrNull { it[0] == accent } ?: SETS[0]
        val steps = data.steps
        val heart = data.heartRate
        val fractions = floatArrayOf((steps ?: 0) / 10000f, (heart ?: 0) / 180f, data.battery / 100f)
        for (i in 0..2) {
            val r = RADII[i]
            val oval = RectF(CENTRE - r, CENTRE - r, CENTRE + r, CENTRE + r)
            val sweep = (fractions[i] * 360f).coerceIn(0.5f, 360f)
            ring.color = colors[i]
            if (!ambient) {
                ring.strokeWidth = WIDTH
                ring.alpha = 48
                canvas.drawArc(oval, -90f, 360f, false, ring)
                ring.strokeWidth = WIDTH + 8
                ring.alpha = 60
                canvas.drawArc(oval, -90f, sweep, false, ring)
            }
            ring.strokeWidth = if (ambient) 3f else WIDTH
            ring.alpha = if (ambient) 120 else 255
            canvas.drawArc(oval, -90f, sweep, false, ring)
        }
        words("${time.dayShort()} ${time.dayOfMonth} ${time.monthShort()}", CENTRE, 160f, 15f, bold, GREY,
            if (ambient) 170 else 255, spacing = 0.2f)
        val hour = time.displayHour(data.is24Hour)
        val clock = "${if (data.is24Hour) hour.pad2() else "$hour"}:${time.minute.pad2()}"
        words(clock, CENTRE, 246f, 80f, light, WHITE, if (ambient) 230 else 255)
        if (ambient) return
        val values = arrayOf(steps?.toString() ?: "--", heart?.toString() ?: "--", "${data.battery}%")
        for (i in 0..2) {
            words(values[i], COLUMNS[i], 292f, 23f, bold, colors[i])
            words(LABELS[i], COLUMNS[i], 311f, 11f, bold, LABEL, spacing = 0.2f)
        }
    }

    private companion object {
        const val WIDTH = 15f
        const val WHITE = 0xFFFFFFFF.toInt()
        const val GREY = 0xFF9A9A9A.toInt()
        const val LABEL = 0xFF7A7A7A.toInt()
        val RADII = floatArrayOf(208f, 186f, 164f)
        val COLUMNS = floatArrayOf(139f, 225f, 311f)
        val LABELS = arrayOf("STEPS", "BPM", "BATT")
        val SETS = listOf(
            intArrayOf(0xFFFF2D6F.toInt(), 0xFF9CFF2E.toInt(), 0xFF2EE6FF.toInt()),
            intArrayOf(0xFFFF5A36.toInt(), 0xFFFF9F1C.toInt(), 0xFFFFE156.toInt()),
            intArrayOf(0xFF2F7BFF.toInt(), 0xFF19C3C8.toInt(), 0xFF7CF3A0.toInt()),
            intArrayOf(0xFFC86BFF.toInt(), 0xFFFF6BB5.toInt(), 0xFF6BD6FF.toInt()),
        )
    }
}
