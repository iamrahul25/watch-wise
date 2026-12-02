package com.nightwise.watchwise.faces

import android.content.res.AssetManager
import android.graphics.Color
import java.time.ZonedDateTime

/**
 * Classic Analog — steel dial with hour bars, the weekday under 12, a date window at 3 and a
 * sweeping accent second hand. Ambient: dimmed dial with the hour and minute hands.
 *
 * Mirrors classic_analog() in tools/gen_more_faces.py, which also writes the pictures.
 */
class AnalogPainter(assets: AssetManager) : PicturePainter(assets, "analog") {

    private val bold = grotesk(700)

    override fun paint(time: ZonedDateTime, data: FaceData, accent: Int, ambient: Boolean) {
        val seconds = time.second + time.nano / 1e9f
        val minutes = time.minute + time.second / 60f
        val hours = time.hour % 12 + time.minute / 60f
        picture("dial", alpha = if (ambient) 110 else 255)
        words("${time.dayOfMonth}", 353f, 225f + 7f, 20f, bold, Color.WHITE, if (ambient) 110 else 255)
        if (!ambient) words(time.dayShort(), CENTRE, 150f, 13f, bold, accent, spacing = 0.3f)
        val hands = if (ambient) 210 else 255
        picture("hand_hour", angle = hours * 30f, alpha = hands)
        picture("hand_minute", angle = minutes * 6f, alpha = hands)
        if (!ambient) {
            picture("hand_second", angle = seconds * 6f, tint = accent)
            picture("cap")
        }
    }
}
