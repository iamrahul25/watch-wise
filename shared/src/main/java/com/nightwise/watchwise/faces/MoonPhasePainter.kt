package com.nightwise.watchwise.faces

import android.content.res.AssetManager
import java.time.Duration
import java.time.Instant
import java.time.ZonedDateTime

/**
 * Moon Phase — tonight's moon over a star field, with its phase name, the day of its cycle and
 * the time. Ambient: a dim moon and the time.
 *
 * Mirrors moon_phase() in tools/gen_more_faces.py, which also writes the 29 moon pictures. The
 * watch gets the phase from the system; here it is worked out from a known new moon.
 */
class MoonPhasePainter(assets: AssetManager) : PicturePainter(assets, "moonphase") {

    private val light = grotesk(300)
    private val medium = grotesk(500)

    override fun paint(time: ZonedDateTime, data: FaceData, accent: Int, ambient: Boolean) {
        val days = Duration.between(NEW_MOON, time.toInstant()).toMinutes() / 1440.0
        val position = (((days % SYNODIC) + SYNODIC) % SYNODIC).toInt().coerceIn(0, 28)
        if (!ambient) {
            picture("stars")
            picture("halo", tint = accent)
        }
        val moon = bitmap("moon_${position.pad2()}")
        picture("moon_${position.pad2()}", CENTRE - moon.width / 2f, 160f - moon.height / 2f,
            alpha = if (ambient) 120 else 255)
        val hour = time.displayHour(data.is24Hour)
        val clock = "${if (data.is24Hour) hour.pad2() else "$hour"}:${time.minute.pad2()}"
        words(clock, CENTRE, 318f, 66f, light, WHITE, if (ambient) 200 else 255)
        if (!ambient) {
            words(NAMES[phaseType(position)], CENTRE, 350f, 13f, medium, accent, spacing = 0.3f)
            val date = "${time.dayShort()} ${time.dayOfMonth} ${time.monthShort()} · DAY ${position + 1}"
            words(date, CENTRE, 375f, 13f, medium, GREY, spacing = 0.15f)
        }
    }

    /** The phase name's index for a day of the cycle, like [MOON_PHASE_TYPE]. */
    private fun phaseType(position: Int) = when (position) {
        0 -> 0
        in 1..6 -> 1
        7 -> 2
        in 8..13 -> 3
        14, 15 -> 4
        in 16..21 -> 5
        22 -> 6
        else -> 7
    }

    private companion object {
        val NEW_MOON: Instant = Instant.parse("2000-01-06T18:14:00Z")
        const val SYNODIC = 29.530588853
        const val WHITE = 0xFFFFFFFF.toInt()
        const val GREY = 0xFF8A8A8A.toInt()
        val NAMES = arrayOf("NEW MOON", "WAXING CRESCENT", "FIRST QUARTER", "WAXING GIBBOUS", "FULL MOON",
            "WANING GIBBOUS", "LAST QUARTER", "WANING CRESCENT")
    }
}
