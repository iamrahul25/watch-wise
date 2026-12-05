package com.nightwise.watchwise.faces

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Picture
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.SweepGradient
import org.json.JSONArray
import org.json.JSONObject

/**
 * A picture of a face drawn from shapes: rectangles, rounded rectangles, ellipses, lines, arcs,
 * rows of boxes, text and photos, with solid or gradient paint. They come from the HTML
 * prototypes' own canvas calls (tools/html_vector.py), the same shapes the watch face draws.
 *
 * Drawn once into a [Picture]; after that each frame only replays it.
 */
class VectorArt(
    json: JSONObject,
    private val assets: AssetManager,
    private val bitmap: (String) -> Bitmap,
) {
    val width = json.getDouble("w").toFloat()
    val height = json.getDouble("h").toFloat()
    private val shapes = json.getJSONArray("s")
    private var recorded: Picture? = null

    /** Draws the picture with its corner at ([x], [y]), turned [angle] degrees about its middle. */
    fun draw(canvas: Canvas, x: Float, y: Float, angle: Float = 0f, alpha: Int = 255, scale: Float = 1f) {
        if (alpha <= 0) return
        val picture = recorded ?: record().also { recorded = it }
        canvas.save()
        canvas.translate(x, y)
        if (scale != 1f) canvas.scale(scale, scale)
        if (angle != 0f) canvas.rotate(angle, width / 2, height / 2)
        if (alpha < 255) canvas.saveLayerAlpha(0f, 0f, width, height, alpha)
        canvas.drawPicture(picture)
        if (alpha < 255) canvas.restore()
        canvas.restore()
    }

    private fun record(): Picture {
        val picture = Picture()
        val c = picture.beginRecording(width.toInt().coerceAtLeast(1), height.toInt().coerceAtLeast(1))
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val box = RectF()
        for (i in 0 until shapes.length()) {
            val s = shapes.getJSONObject(i)
            paint.reset()
            paint.isAntiAlias = true
            s.opt("p")?.let { style(paint, it) }
            fun f(name: String) = s.getDouble(name).toFloat()
            when (s.getString("k")) {
                "rect" -> c.drawRect(f("x"), f("y"), f("x") + f("w"), f("y") + f("h"), paint)
                "rrect" -> {
                    box.set(f("x"), f("y"), f("x") + f("w"), f("y") + f("h"))
                    c.drawRoundRect(box, f("r"), f("r"), paint)
                }
                "oval" -> {
                    box.set(f("x"), f("y"), f("x") + f("w"), f("y") + f("h"))
                    c.drawOval(box, paint)
                }
                "line", "arc" -> {
                    stroke(paint, s)
                    if (s.getString("k") == "line") {
                        c.drawLine(f("x1"), f("y1"), f("x2"), f("y2"), paint)
                    } else {
                        val cx = f("cx")
                        val cy = f("cy")
                        box.set(cx - f("w") / 2, cy - f("h") / 2, cx + f("w") / 2, cy + f("h") / 2)
                        // Watch Face Format arcs start at 12 o'clock; Android's at 3.
                        c.drawArc(box, f("a0") - 90f, f("sweep"), false, paint)
                    }
                }
                "bars" -> {
                    paint.isAntiAlias = false  // rows meet edge to edge
                    val boxes = s.getJSONArray("boxes")
                    for (j in 0 until boxes.length()) {
                        val b = boxes.getJSONArray(j)
                        c.drawRect(
                            b.getDouble(0).toFloat(), b.getDouble(1).toFloat(),
                            b.getDouble(2).toFloat(), b.getDouble(3).toFloat(), paint,
                        )
                    }
                }
                "text" -> {
                    paint.typeface = Fonts.static(assets, "${s.getString("font")}.ttf")
                    paint.textSize = f("size")
                    paint.textAlign = when (s.getString("align")) {
                        "center" -> Paint.Align.CENTER
                        "end" -> Paint.Align.RIGHT
                        else -> Paint.Align.LEFT
                    }
                    paint.letterSpacing = s.optDouble("spacing", 0.0).toFloat()
                    c.drawText(s.getString("s"), f("x"), f("base"), paint)
                }
                "img" -> {
                    paint.alpha = (255 * s.optDouble("a", 1.0)).toInt()
                    paint.isFilterBitmap = true
                    box.set(f("x"), f("y"), f("x") + f("w"), f("y") + f("h"))
                    c.drawBitmap(bitmap(s.getString("res")), null, box, paint)
                }
            }
        }
        picture.endRecording()
        return picture
    }

    private fun stroke(paint: Paint, s: JSONObject) {
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = s.getDouble("t").toFloat()
        paint.strokeCap = when (s.getString("cap")) {
            "ROUND" -> Paint.Cap.ROUND
            "SQUARE" -> Paint.Cap.SQUARE
            else -> Paint.Cap.BUTT
        }
        s.optJSONArray("dash")?.let { dash ->
            val list = FloatArray(dash.length()) { dash.getDouble(it).toFloat() }
            val even = if (list.size % 2 == 0) list else list + list
            paint.pathEffect = DashPathEffect(even, 0f)
        }
    }

    private fun style(paint: Paint, p: Any) {
        if (p is String) {
            paint.color = p.toLong(16).toInt()
            return
        }
        val o = p as JSONObject
        val stops = o.getJSONArray("stops")
        val colors = IntArray(stops.length()) { stops.getJSONArray(it).getString(1).toLong(16).toInt() }
        val positions = FloatArray(stops.length()) { stops.getJSONArray(it).getDouble(0).toFloat().coerceIn(0f, 1f) }
        fun v(key: String) = o.getJSONArray(key).floats()
        paint.shader = when {
            o.has("lin") -> v("lin").let { LinearGradient(it[0], it[1], it[2], it[3], colors, positions, Shader.TileMode.CLAMP) }
            o.has("rad") -> v("rad").let {
                RadialGradient(it[0], it[1], it[2].coerceAtLeast(0.01f), colors, positions, Shader.TileMode.CLAMP)
            }
            else -> v("sweep").let {
                SweepGradient(it[0], it[1], colors, positions).apply {
                    setLocalMatrix(Matrix().apply { setRotate(it[2], it[0], it[1]) })
                }
            }
        }
    }

    private fun JSONArray.floats() = FloatArray(length()) { getDouble(it).toFloat() }
}
