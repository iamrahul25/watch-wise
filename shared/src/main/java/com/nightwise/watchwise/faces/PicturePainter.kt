package com.nightwise.watchwise.faces

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.graphics.Rect
import android.graphics.Typeface
import java.time.ZonedDateTime

/**
 * Base of the faces from tools/gen_more_faces.py: pictures from assets/<face> (the same ones
 * the watch face uses) with live text over them, on the 450 x 450 design artboard.
 */
abstract class PicturePainter(protected val assets: AssetManager, private val folder: String) : FacePainter {

    private val images = HashMap<String, Bitmap>()
    private val image = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val text = Paint(Paint.ANTI_ALIAS_FLAG)
    protected lateinit var canvas: Canvas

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
        this.canvas = canvas
        paint(time, data, accent, ambient)
        canvas.restore()
    }

    protected abstract fun paint(time: ZonedDateTime, data: FaceData, accent: Int, ambient: Boolean)

    /** A bitmap from assets/<folder>/[name] (".png" unless it has an extension). */
    protected fun bitmap(name: String): Bitmap = images.getOrPut(name) {
        val file = if ('.' in name) name else "$name.png"
        assets.open("$folder/$file").use { BitmapFactory.decodeStream(it) }
    }

    /** Draws a picture at ([x], [y]), turned [angle] degrees clockwise about its centre. */
    protected fun picture(
        name: String,
        x: Float = 0f,
        y: Float = 0f,
        angle: Float = 0f,
        tint: Int? = null,
        alpha: Int = 255,
    ) {
        val bitmap = bitmap(name)
        image.colorFilter = tint?.let { PorterDuffColorFilter(it, PorterDuff.Mode.SRC_IN) }
        image.alpha = alpha
        canvas.save()
        canvas.rotate(angle, x + bitmap.width / 2f, y + bitmap.height / 2f)
        canvas.drawBitmap(bitmap, x, y, image)
        canvas.restore()
    }

    /** Text on [baseline]; [x] is its centre, left or right edge by [align]. */
    protected fun words(
        value: String,
        x: Float,
        baseline: Float,
        size: Float,
        font: Typeface,
        color: Int,
        alpha: Int = 255,
        align: Paint.Align = Paint.Align.CENTER,
        spacing: Float = 0f,
        glow: Float = 0f,
    ) {
        text.typeface = font
        text.textSize = size
        text.textAlign = align
        text.letterSpacing = spacing
        text.color = color
        text.alpha = alpha
        if (glow > 0f) text.setShadowLayer(glow, 0f, 0f, Color.BLACK) else text.clearShadowLayer()
        canvas.drawText(value, x, baseline, text)
    }

    protected fun grotesk(weight: Int) = Fonts.get(assets, Fonts.SPACE_GROTESK, weight)

    protected companion object {
        const val CENTRE = 225f
    }
}
