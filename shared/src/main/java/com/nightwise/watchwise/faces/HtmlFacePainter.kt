package com.nightwise.watchwise.faces

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Paint
import android.graphics.RectF
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZonedDateTime
import java.time.temporal.ChronoUnit
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Faces copied from the HTML prototypes. Draws assets/<folder>/spec.json, written by
 * tools/gen_html_faces.py from the same description as the watch face: rectangles, text and
 * pictures made of shapes ([VectorArt]); only photos the prototypes use are bitmaps.
 */
class HtmlFacePainter(assets: AssetManager, folder: String) : PicturePainter(assets, folder) {

    private val spec = JSONObject(assets.open("$folder/spec.json").bufferedReader().use { it.readText() })
    private val full = spec.getJSONArray("full").items()
    private val dim = spec.getJSONArray("ambient").items()
    private val shape = Paint(Paint.ANTI_ALIAS_FLAG)
    private val frame = Paint(Paint.FILTER_BITMAP_FLAG)
    private val box = RectF()
    private val folderName = folder

    /** Pictures and animation frames made of shapes (all but the prototypes' own photos). */
    private val vectors: Map<String, VectorArt> = spec.optJSONObject("vectors")?.let { o ->
        o.keys().asSequence().associateWith { VectorArt(o.getJSONObject(it), assets, ::bitmap) }
    } ?: emptyMap()
    private val vectorFrames: Map<String, List<VectorArt>> = spec.optJSONObject("frames")?.let { o ->
        o.keys().asSequence().associateWith { name ->
            val list = o.getJSONArray(name)
            List(list.length()) { VectorArt(list.getJSONObject(it), assets, ::bitmap) }
        }
    } ?: emptyMap()

    /** A picture by name: its shapes when it has them, else the photo. */
    private fun art(name: String, x: Float, y: Float, angle: Float = 0f, alpha: Int = 255) {
        val shapes = vectors[name]
        if (shapes != null) shapes.draw(canvas, x, y, angle, alpha) else picture(name, x, y, angle = angle, alpha = alpha)
    }

    /** The frame each animation showed last; only that one is kept decoded. */
    private val frames = HashMap<String, Pair<Int, Bitmap>>()

    private class Item(private val o: JSONObject) {
        val type: String = o.getString("type")
        val x = o.getDouble("x").toFloat() * SCALE
        val y = o.optDouble("y", 0.0).toFloat() * SCALE
        val w = o.optDouble("w", 0.0).toFloat() * SCALE
        val h = o.optDouble("h", 0.0).toFloat() * SCALE
        val radius = o.optDouble("r", 0.0).toFloat() * SCALE
        val size = o.optDouble("size", 0.0).toFloat() * SCALE
        val base = o.optDouble("base", 0.0).toFloat() * SCALE
        val color = (0xFF000000 or o.optString("color", "000000").toLong(16)).toInt()
        val opacity = o.optInt("alpha", 255)
        val src: String = o.optString("src")
        val turns: String = o.optString("turns")
        val dx = o.optDouble("dx", 0.0).toFloat() * SCALE
        val spacing = o.optDouble("spacing", 0.0).toFloat()
        val count = o.optInt("count")
        val ms = o.optInt("ms")
        /** (second, x, y) for a picture that moves each second. */
        val spots = o.optJSONArray("spots")?.let { a ->
            List(a.length()) { i -> a.getJSONArray(i).let { Triple(it.getInt(0), it.getDouble(1).toFloat() * SCALE, it.getDouble(2).toFloat() * SCALE) } }
        }
        val factors = o.optJSONArray("factors")?.let { f -> FloatArray(f.length()) { f.getDouble(it).toFloat() } }
        val font: String = o.optString("font")
        val text: String = o.optString("text")
        val upper = o.optBoolean("upper")
        val fade: String = o.optString("fade")
        val k = o.optDouble("k", 0.0)
        val offset = o.optDouble("o", 0.0).toFloat()
        val swing = o.optDouble("swing", 0.0).toFloat()
        val rate = o.optDouble("rate", 0.0)
        val glow = o.optJSONArray("glow")?.let { it.getDouble(0).toFloat() to it.getDouble(1).toFloat() }
        val loops = o.optInt("loops")
        val waves = o.optInt("waves")
        val phase = o.optDouble("phase", 0.0).toFloat()
        val sway = o.optDouble("sway", 0.0).toFloat() * SCALE
        val start = o.optDouble("start", 0.0).toFloat() * SCALE
        val speed = o.optDouble("speed", 0.0).toFloat() * SCALE
        val span = o.optDouble("span", 0.0).toFloat() * SCALE
        val turn: String = o.optString("turn")
        val grow: String = o.optString("grow")
        val blink: String = o.optString("blink")
        val align = when (o.optString("align")) {
            "center" -> Paint.Align.CENTER
            "end" -> Paint.Align.RIGHT
            else -> Paint.Align.LEFT
        }
        val conditions = o.optJSONArray("when").let { tests ->
            List(tests?.length() ?: 0) { i ->
                val test = tests!!.getJSONArray(i)
                Triple(test.getString(0), test.getInt(1), test.getInt(2))
            }
        }
    }

    private fun JSONArray.items() = List(length()) { Item(getJSONObject(it)) }

    override fun paint(time: ZonedDateTime, data: FaceData, accent: Int, ambient: Boolean) {
        val millis = time.toInstant().toEpochMilli()
        val alpha = if (ambient) 200 else 255
        for (item in if (ambient) dim else full) {
            if (!blinking(item.blink, time)) continue
            if (item.conditions.any { (name, low, high) -> tested(name, time, data) !in low..high }) continue
            canvas.save()
            if (item.turn.isNotEmpty()) canvas.rotate(angle(item.turn, time), CENTRE, CENTRE)
            when (item.type) {
                "image" -> image(item, data, if (item.fade.isEmpty()) alpha else (alpha * fade(item.fade, time)).toInt())
                "fall" -> fall(item, time, alpha)
                "spin" -> spin(item, time, alpha)
                "drift" -> {
                    val seconds = time.toLocalTime().toNanoOfDay() / 1e9
                    val x = ((item.start + item.speed * seconds) % item.span).toFloat() - item.w
                    art(item.src, x, item.y, alpha = alpha)
                }
                "hand" -> art(
                    item.src,
                    item.x,
                    item.y,
                    angle = angle(item.turns, time),
                    alpha = alpha * item.opacity / 255,
                )
                "slide" -> art(item.src, item.x + item.dx * (time.second + time.nano / 1e9f), item.y, alpha = alpha)
                "anim" -> animation(item, ((millis / item.ms) % item.count).toInt())
                "hop" -> item.spots?.firstOrNull { it.first == time.second }?.let { (_, x, y) ->
                    art(item.src, x, y, alpha = alpha)
                }
                "flick" -> item.factors?.let { f ->
                    // the same picture, a little brighter or dimmer each frame
                    art(item.src, item.x, item.y, alpha = (alpha * f[((millis / item.ms) % f.size).toInt()]).toInt())
                }
                "rect", "circle" -> shape(item, data, alpha)
                else -> {
                    val value = PLACEHOLDER.replace(item.text) { value(it.groupValues[1], time, data) }
                    words(
                        if (item.upper) value.uppercase() else value,
                        item.x,
                        item.base,
                        item.size,
                        Fonts.static(assets, "${item.font}.ttf"),
                        item.color,
                        alpha * item.opacity / 255,
                        item.align,
                        item.spacing,
                    )
                }
            }
            canvas.restore()
        }
    }

    private fun image(item: Item, data: FaceData, alpha: Int) {
        if (item.grow.isEmpty()) return art(item.src, item.x, item.y, alpha = alpha * item.opacity / 255)
        canvas.save()
        canvas.clipRect(item.x, item.y, item.x + item.w * level(item.grow, data) / 100f, item.y + item.h)
        art(item.src, item.x, item.y, alpha = alpha)
        canvas.restore()
    }

    /** Whether a blinking item shows now: the first or second half of its cycle. */
    private fun blinking(name: String, time: ZonedDateTime): Boolean {
        if (name.isEmpty()) return true
        if (name.startsWith("beat")) {
            val big = (time.second * 1000 + time.nano / 1_000_000) % 800 < 160
            return big == name.endsWith("on")
        }
        val period = if (name.startsWith("fast")) 250 else 1000
        val firstHalf = time.nano / 1_000_000 % period < period / 2
        return firstHalf == name.endsWith("on")
    }

    /** A layer of a movement: gears and balance wheels turning, and rings with a pulse of light. */
    private fun spin(item: Item, time: ZonedDateTime, alpha: Int) {
        val daySeconds = time.toLocalTime().toNanoOfDay() / 1e9
        val beats = (time.minute * 60 + time.second + time.nano / 1e9) * 2
        val settle = ((beats - floor(beats)) / 0.14).coerceAtMost(1.0) - 1
        val train = (floor(beats) + 1 + 2.4 * settle * settle * settle + 1.4 * settle * settle) * 3
        val swing = item.swing * sin(time.nano / 1e9f * 2 * PI.toFloat())
        val angle = ((item.k * train + item.rate * daySeconds) % 360).toFloat() + item.offset + swing
        var strength = item.opacity / 255f
        item.glow?.let { (radius, base) ->
            val at = (time.second + time.nano / 1e9f) / 7.5f % 1 * 340
            strength = (base + 0.3f * (1 - abs(radius - at) / 44).coerceIn(0f, 1f)).coerceAtMost(1f)
        }
        art(item.src, item.x, item.y, angle = angle, alpha = (alpha * strength).toInt())
    }

    private fun fall(item: Item, time: ZonedDateTime, alpha: Int) {
        val t = time.second + time.nano / 1e9f
        val x = item.x + item.sway * sin(t * item.waves * PI.toFloat() / 30 + item.phase)
        val down = (t * item.loops * item.h / 60) % item.h
        art(item.src, x, item.y + down, alpha = alpha)
        art(item.src, x, item.y + down - item.h, alpha = alpha)
    }

    /** How strong a fading picture is, 0..1: a breathing glow, or the backlight of the digital
     * faces, on for a moment every 15 seconds. */
    private fun fade(name: String, time: ZonedDateTime): Float {
        if (name == "breath") return 0.5f + 0.5f * sin((time.second + time.nano / 1e9f) * 1.361357f)
        val t = (time.second + time.nano / 1e9f) % 15
        return ((t - 10) * 4).coerceIn(0f, 1f) * ((12.6f - t) / 0.6f).coerceIn(0f, 1f)
    }

    private fun animation(item: Item, index: Int) {
        vectorFrames[item.src]?.let { frames ->
            frames[index % frames.size].draw(canvas, item.x, item.y)
            return
        }
        var shown = frames[item.src]
        if (shown?.first != index) {
            val file = "$folderName/${item.src}_${index.pad2()}.webp"
            shown = index to assets.open(file).use { BitmapFactory.decodeStream(it) }
            frames[item.src] = shown
        }
        canvas.drawBitmap(shown.second, item.x, item.y, frame)
    }

    private fun shape(item: Item, data: FaceData, alpha: Int) {
        val share = if (item.grow.isEmpty()) 1f else level(item.grow, data) / 100f
        if (share <= 0f) return
        shape.color = item.color
        shape.alpha = alpha * item.opacity / 255
        box.set(item.x, item.y, item.x + item.w * share, item.y + item.h)
        if (item.type == "circle") {
            canvas.drawOval(box, shape)
        } else {
            canvas.drawRoundRect(box, item.radius, item.radius, shape)
        }
    }

    /** A reading as the watch face sees it: 0 when there is none. */
    private fun number(name: String, data: FaceData) = when (name) {
        "steps" -> data.steps ?: 0
        "hr" -> data.heartRate ?: 0
        else -> data.battery
    }

    /** The value a condition tests; "steps@100" is the hundreds digit of steps. */
    private fun tested(name: String, time: ZonedDateTime, data: FaceData): Int {
        if ('@' !in name) return whole(name, time, data)
        val (value, unit) = name.split('@')
        return whole(value, time, data) / unit.toInt() % 10
    }

    private fun whole(name: String, time: ZonedDateTime, data: FaceData) = when (name) {
        "h24" -> if (data.is24Hour) 1 else 0
        "second" -> time.second
        "minute" -> time.minute
        "shown" -> time.displayHour(data.is24Hour)
        "xmas" -> daysToChristmas(time)
        "roll" -> time.nano / 125_000_000
        "month" -> time.monthValue
        "day" -> time.dayOfMonth
        "h1" -> time.displayHour(data.is24Hour) / 10
        "h2" -> time.displayHour(data.is24Hour) % 10
        "m1" -> time.minute / 10
        "m2" -> time.minute % 10
        "s1" -> time.second / 10
        "s2" -> time.second % 10
        "pct" -> stepPercent(data).toInt()
        "hour" -> time.hour
        "h12m" -> time.hour % 12 * 60 + time.minute
        "dow" -> time.dayOfWeek.value % 7 + 1
        "weather" -> if (data.temperatureC == null) 0 else 1
        else -> number(name, data)
    }

    /** Degrees clockwise from 12 for a hand. */
    private fun angle(name: String, time: ZonedDateTime) = when (name) {
        "step" -> time.nano / 1e9f * 6
        "sweep" -> (time.second + time.nano / 1e9f) * 6
        "beat6" -> ((time.second + time.nano / 1e9f) * 6).toInt().toFloat()
        "tick" -> {
            val u = (time.nano / 170e6f).coerceAtMost(1f) - 1
            (time.second - 1) * 6 + 6 * (1 + 1.9f * u * u * u + 1.2f * u * u)
        }
        "hour" -> (time.hour % 12 + time.minute / 60f) * 30f
        "minute" -> (time.minute + time.second / 60f) * 6f
        else -> time.second * 6f
    }

    private fun stepPercent(data: FaceData) = (data.steps ?: 0) * 100f / STEP_GOAL

    /** How far along a bar is, 0..100. */
    private fun level(name: String, data: FaceData) =
        if (name == "battery") data.battery.toFloat() else stepPercent(data).coerceAtMost(100f)

    private fun value(name: String, time: ZonedDateTime, data: FaceData): String {
        val steps = data.steps ?: 0
        val hundredsOfMetres = (steps * 0.0076).roundToInt()
        return when (name) {
            "H" -> time.displayHour(data.is24Hour).pad2()
            "MM" -> time.minute.pad2()
            "SS" -> time.second.pad2()
            "DAY" -> time.dayShort().titleCase()
            "DAYF" -> time.dayOfWeek.name.titleCase()
            "temp" -> data.temperatureC.toString()
            "ks" -> (steps / 1000).toString()
            "score" -> steps.toString().padStart(5, '0')
            "goal" -> STEP_GOAL.toString()
            "xmas" -> daysToChristmas(time).toString()
            "left" -> (STEP_GOAL - steps).coerceAtLeast(0).toString()
            "kr" -> (steps % 1000).toString().padStart(3, '0')
            "MON" -> time.monthShort().titleCase()
            "d" -> time.dayOfMonth.toString()
            "dd" -> time.dayOfMonth.pad2()
            "mm" -> time.monthValue.pad2()
            "yy" -> (time.year % 100).pad2()
            "pct" -> stepPercent(data).toInt().toString()
            "pct100" -> stepPercent(data).toInt().coerceAtMost(100).toString()
            "kcal" -> (steps * 0.04).roundToInt().toString()
            "km" -> (hundredsOfMetres / 10).toString()
            "kmf" -> (hundredsOfMetres % 10).toString()
            else -> number(name, data).toString()
        }
    }

    private fun daysToChristmas(time: ZonedDateTime): Int {
        val today = time.toLocalDate()
        var christmas = LocalDate.of(today.year, 12, 25)
        if (today > christmas) christmas = christmas.plusYears(1)
        return ChronoUnit.DAYS.between(today, christmas).toInt()
    }

    private fun String.titleCase() = lowercase().replaceFirstChar { it.uppercase() }

    private companion object {
        /** The prototypes' 360-unit grid on the 450 px artboard. */
        const val SCALE = DESIGN_SIZE / 360f

        /** The prototypes' daily step goal; the watch face uses the watch's own. */
        const val STEP_GOAL = 15000
        val PLACEHOLDER = Regex("""\{(\w+)\}""")
    }
}
