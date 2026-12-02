package com.nightwise.watchwise.faces

import android.content.res.AssetManager
import java.time.ZonedDateTime

/**
 * Weather Sky — a landscape under the sky outside, with the date, time and temperature over it.
 * On the watch the scene follows the weather; previews show a partly cloudy sky by the hour.
 * Ambient: the time and date only.
 *
 * Mirrors weather_sky() in tools/gen_more_faces.py, which also writes the scenes.
 */
class WeatherSkyPainter(assets: AssetManager) : PicturePainter(assets, "weathersky") {

    private val medium = grotesk(500)
    private val semi = grotesk(600)

    override fun paint(time: ZonedDateTime, data: FaceData, accent: Int, ambient: Boolean) {
        if (!ambient) picture(if (time.hour in 6..17) "sky_partly_day" else "sky_partly_night")
        val glow = if (ambient) 0f else 10f
        val date = "${time.dayOfWeek.name} ${time.dayOfMonth} ${time.monthShort()}"
        words(date, CENTRE, 168f, 15f, semi, WHITE, if (ambient) 170 else 255, spacing = 0.2f, glow = glow)
        val hour = time.displayHour(data.is24Hour)
        val clock = "${if (data.is24Hour) hour.pad2() else "$hour"}:${time.minute.pad2()}"
        words(clock, CENTRE, 252f, 82f, medium, WHITE, if (ambient) 230 else 255, glow = glow)
        val temperature = data.temperatureC
        if (!ambient && temperature != null) {
            words("$temperature°C", CENTRE, 290f, 19f, semi, WHITE, glow = glow)
        }
    }

    private companion object {
        const val WHITE = 0xFFFFFFFF.toInt()
    }
}
