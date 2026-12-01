package com.nightwise.watchwise.faces

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import java.time.ZonedDateTime
import java.time.format.TextStyle
import java.util.Locale

/**
 * Particle Sphere — thousands of dots travelling round a sphere, with the time and date over it.
 * On the watch a tap sets off a shockwave, a supernova or a vortex in turn; previews only play
 * the idle loop.
 *
 * Ambient: only the dimmed time and date stay lit.
 *
 * Mirrors the Watch Face Format version from tools/gen_watchfaces.py (particle_sphere), which
 * also writes the loop frames (tools/particle_sphere.py) to assets/particles.
 */
class ParticleSpherePainter(private val assets: AssetManager) : FacePainter {

    private val light = Fonts.get(assets, ROBOTO, 250)
    private val regular = Fonts.get(assets, ROBOTO, 360)

    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER }
    private val image = Paint(Paint.FILTER_BITMAP_FLAG)
    private var frameShown = -1
    private var bitmap: Bitmap? = null

    override fun draw(
        canvas: Canvas,
        bounds: Rect,
        time: ZonedDateTime,
        data: FaceData,
        accent: Int,
        ambient: Boolean,
    ) {
        val s = bounds.width() / DESIGN_SIZE
        canvas.drawColor(Color.BLACK)
        canvas.save()
        canvas.translate(bounds.left.toFloat(), bounds.top.toFloat())
        canvas.scale(s, s)

        if (!ambient) sphere(canvas, time)

        val alpha = if (ambient) 220 else 255
        val hour = time.displayHour(data.is24Hour)
        val clock = "${if (data.is24Hour) hour.pad2() else "$hour"}:${time.minute.pad2()}"
        words(canvas, clock, TIME_BASE, 63f, light, alpha)
        val date = "${time.dayShort()}, ${time.month.getDisplayName(TextStyle.SHORT, Locale.US).uppercase()}" +
            " ${time.dayOfMonth}"
        words(canvas, date, DATE_BASE, 16.2f, regular, alpha * 7 / 10, 0.25f)
        canvas.restore()
    }

    /** The frame of the idle loop due at [time], centred on the face. */
    private fun sphere(canvas: Canvas, time: ZonedDateTime) {
        val millis = time.toInstant().toEpochMilli()
        val frame = ((millis % LOOP_MILLIS) * FRAMES / LOOP_MILLIS).toInt()
        if (frame != frameShown) {
            bitmap = assets.open("particles/loop_${frame.pad2()}.webp").use { BitmapFactory.decodeStream(it) }
            frameShown = frame
        }
        val picture = bitmap ?: return
        canvas.drawBitmap(picture, CENTRE - picture.width / 2f, CENTRE - picture.height / 2f, image)
    }

    /** A centred line on [baseline] with the design's black glow behind it. */
    private fun words(
        canvas: Canvas,
        value: String,
        baseline: Float,
        size: Float,
        font: Typeface,
        alpha: Int,
        spacing: Float = 0f,
    ) {
        text.typeface = font
        text.textSize = size
        text.letterSpacing = spacing
        // The shadow radius is in screen pixels' design units: wide faint glow, then a tight one.
        for (radius in floatArrayOf(11f, 4.5f)) {
            text.color = Color.WHITE
            text.alpha = alpha
            text.setShadowLayer(radius, 0f, 0f, Color.BLACK)
            canvas.drawText(value, CENTRE, baseline, text)
        }
        text.clearShadowLayer()
    }

    private companion object {
        const val ROBOTO = "roboto.ttf"
        const val CENTRE = 225f
        const val TIME_BASE = 236.7f
        const val DATE_BASE = 266.8f
        const val LOOP_MILLIS = 1500L
        const val FRAMES = 30
    }
}
