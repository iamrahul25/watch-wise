package com.nightwise.watchwise.mobile.ui

import android.graphics.BitmapFactory
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.nightwise.watchwise.faces.Accent
import com.nightwise.watchwise.faces.WatchFace
import com.nightwise.watchwise.mobile.CompanionViewModel
import com.nightwise.watchwise.mobile.Link
import com.nightwise.watchwise.mobile.Notice
import com.nightwise.watchwise.mobile.Tone

private val WatchFace.about: String
    get() = when (this) {
        WatchFace.MONO_STACK -> "Giant stacked hours and minutes, ringed by a dot for every second."
        WatchFace.DOT_MATRIX -> "LED dot digits with your steps, calories and heart rate underneath."
        WatchFace.EMBER_FOREST -> "A pixel-art campfire that flickers under the pines while you walk."
        WatchFace.SHELL_WINDOW -> "Your day as a terminal window: date, status and what's next."
        WatchFace.SHELL_FULL -> "The terminal, edge to edge, with text as large as it gets."
        WatchFace.STACK -> "Tall hours over bright minutes, with date and stats at a glance."
        WatchFace.OUTLINE -> "Solid and outlined digits beside a tidy column of readings."
        WatchFace.COMMIT_GRID -> "A developer dashboard: your step goal fills a contribution-style grid."
        WatchFace.SILHOUETTE -> "A shadow behind frosted glass, with the day, time and battery beside it."
        WatchFace.JAVA -> "Your watch as a Java class, in bold IDE colours."
        WatchFace.SQL -> "A query for the time, answered as a bold result table."
        WatchFace.ORBIT -> "Rings of hours, minutes and seconds turning around the date."
        WatchFace.CLASSIC_ANALOG -> "A clean dial with gliding hands, a date window and a sweeping second hand."
        WatchFace.MOON_PHASE -> "Tonight's moon, in its real phase, over a quiet star field."
        WatchFace.WEATHER_SKY -> "A landscape that follows your weather, from sunshine and stars to rain, snow and lightning."
        WatchFace.SOLAR_DAY -> "Your day as a 24-hour ring, with the sun travelling round it and the next sunrise or sunset."
        WatchFace.ACTIVITY_RINGS -> "Glowing rings for your steps, heart rate and battery around the time."
        WatchFace.PARTICLE_SPHERE -> "A living sphere of particles. Tap for a shockwave, supernova or vortex."
        WatchFace.SPACE_TERMINAL -> "A pixel astronaut on a moon, beside a terminal column of readings."
        WatchFace.RETRO_PIXEL -> "A pixel night over the city, watched from a rooftop with a cat."
        WatchFace.TURBO_C -> "A blue DOS editor that keeps compiling the time, with your readings written as code."
        WatchFace.BIOS -> "An old setup utility showing the time, date and readings as settings."
        WatchFace.CLAUDE_CODE -> "A terminal with a lively pixel mascot, your steps and heart rate written as tool calls."
        WatchFace.CLAUDE_DETAILED -> "The Claude terminal with more to read: step goal, heart rate, distance and battery."
        WatchFace.CLAUDE_BUDDY -> "An orange pixel creature that looks around, checks its watch and hops above the time."
        WatchFace.BLUE_SCREEN -> "A blue error screen that reports your steps, heart rate and battery beside a QR code."
        WatchFace.WINDOWS_XP -> "Green hills, a Luna window with your readings, a blocky goal bar and the taskbar."
        WatchFace.WINDOWS_7 -> "A glassy blue desktop with your readings in an Aero window."
        WatchFace.WINDOWS_8 -> "A Start screen of flat tiles for the time, date, steps, heart rate and battery."
        WatchFace.SIMPLE -> "A huge time on black with four colourful readouts around it."
        WatchFace.CHATGPT -> "A chat that answers with the time, date and how far you've walked."
        WatchFace.VS_CODE -> "Your readings as constants in a dark code editor, with the goal in its terminal."
        WatchFace.TIMEWISE -> "A cream field-watch dial in a steel case, with battery, day and date beside lumed hands."
        WatchFace.TIMEWISE_DARK -> "The field watch on black, with contour lines across the lower dial."
        WatchFace.DUSK -> "The hour is the sharp edge of a shadow; a single steel hand shows the minutes."
        WatchFace.SIGNAL -> "Warm paper, big digits and moving line icons for steps, heart and battery."
        WatchFace.SIGNAL_DARK -> "Signal on near-black: big digits and moving line icons."
        WatchFace.TURBO_C_DETAILED -> "The Turbo C++ compiling box with today's steps, calories, distance, heart rate, goal and power."
        WatchFace.NIXIE -> "Four glowing nixie tubes on a brass rail, with date, steps, heart rate, power and goal below."
        WatchFace.GREEN_LCD -> "A chunky green pixel screen in the style of old phones and handhelds, with a beating heart."
        WatchFace.CASIO_DIGITAL -> "A classic digital watch with ghost segments and a backlight that comes on now and then."
        WatchFace.CASIO_WORLD -> "A world-time digital watch with a small hand dial, a blinking map and a big LCD time."
        WatchFace.EXCEL -> "Your readings laid out in a spreadsheet, with a data bar for the goal and a steps column."
        WatchFace.SNAKE -> "A snake laps the dial once a minute, eating a fruit every five seconds and growing as it goes."
        WatchFace.PAC_MAN -> "Pac-Man eats one dot a second round a neon maze while four ghosts give chase."
        WatchFace.CHRISTMAS -> "Snow drifts over a lit tree, bulbs round the edge count the seconds, and the days to Christmas count down."
        WatchFace.LOFI -> "A couple share earphones on a bench above the city, with drifting clouds, twinkling stars and floating notes."
        WatchFace.NOKIA -> "A glowing green phone screen with the start-up logo and slanted segment digits."
        WatchFace.STARLIT -> "A boy hides a flower behind his back while stars twinkle, hearts rise and fireflies drift around the bench."
        WatchFace.DOT_PILLS -> "A large glowing time over a dotted seconds track, with a beating heart pill, a steps pill that fills with your goal, distance and battery."
        WatchFace.MECHANICAL -> "An open-worked dial where the gear train steps twice a second beside a swinging balance wheel, with day and date, steps, heart rate and battery."
        WatchFace.TOURBILLON -> "A rose gold skeleton watch with turning gears and a rotating tourbillon cage under lance hands."
        WatchFace.CYLINDER -> "The time rolls past on gold drums, surrounded by turning gears, a balance wheel, a guilloche disc and a small seconds dial."
        WatchFace.MANDALA -> "Rings of silver filigree turn against each other while a pulse of light runs outwards around a quiet centre."
    }

private val WatchFace.readings: List<String>
    get() = when (this) {
        WatchFace.MONO_STACK -> listOf("Seconds ring", "Date", "Battery", "Temperature")
        WatchFace.DOT_MATRIX -> listOf("Steps", "Calories", "Heart rate", "Battery")
        WatchFace.EMBER_FOREST -> listOf("Animated", "Step goal", "Battery")
        WatchFace.SHELL_WINDOW, WatchFace.SHELL_FULL ->
            listOf("Next event", "Steps", "Heart rate", "Weather", "Battery")
        WatchFace.STACK -> listOf("Sunrise", "Next event", "Steps", "Heart rate", "Weather")
        WatchFace.OUTLINE -> listOf("Sunrise", "Next event", "Heart rate", "Weather", "Battery")
        WatchFace.COMMIT_GRID -> listOf("Step goal grid", "Steps", "Heart rate", "Weather", "Battery")
        WatchFace.SILHOUETTE -> listOf("Day and date", "Battery")
        WatchFace.JAVA -> listOf("Day", "Steps", "Heart rate", "Battery")
        WatchFace.SQL -> listOf("Day", "Steps", "Heart rate")
        WatchFace.ORBIT -> listOf("Day", "Date", "Month", "Seconds")
        WatchFace.CLASSIC_ANALOG -> listOf("Day", "Date", "Seconds")
        WatchFace.MOON_PHASE -> listOf("Moon phase", "Day of cycle", "Date")
        WatchFace.WEATHER_SKY -> listOf("Weather", "Temperature", "Date")
        WatchFace.SOLAR_DAY -> listOf("Daylight ring", "Sunrise / sunset", "Date")
        WatchFace.ACTIVITY_RINGS -> listOf("Steps", "Heart rate", "Battery", "Date")
        WatchFace.PARTICLE_SPHERE -> listOf("Animated", "Tap effects", "Date")
        WatchFace.SPACE_TERMINAL -> listOf("Date", "Weather", "Battery", "Heart rate", "Steps")
        WatchFace.RETRO_PIXEL -> listOf("Date", "Seconds", "Battery", "Heart rate", "Steps")
        WatchFace.TURBO_C -> listOf("Date", "Steps", "Heart rate")
        WatchFace.BIOS -> listOf("Date", "Seconds", "Steps", "Heart rate", "Battery")
        WatchFace.CLAUDE_CODE -> listOf("Animated", "Date", "Steps", "Heart rate", "Seconds")
        WatchFace.CLAUDE_DETAILED -> listOf("Animated", "Steps", "Step goal", "Heart rate", "Distance", "Battery")
        WatchFace.CLAUDE_BUDDY -> listOf("Animated", "Date", "Steps", "Heart rate", "Battery")
        WatchFace.BLUE_SCREEN -> listOf("Date", "Steps", "Heart rate", "Battery", "Step goal")
        WatchFace.WINDOWS_XP -> listOf("Date", "Steps", "Heart rate", "Battery", "Step goal")
        WatchFace.WINDOWS_7 -> listOf("Date", "Steps", "Heart rate", "Battery", "Step goal")
        WatchFace.WINDOWS_8 -> listOf("Date", "Steps", "Heart rate", "Battery", "Step goal")
        WatchFace.SIMPLE -> listOf("Weather", "Battery", "Heart rate", "Steps")
        WatchFace.CHATGPT -> listOf("Date", "Steps", "Step goal", "Heart rate", "Battery")
        WatchFace.VS_CODE -> listOf("Date", "Steps", "Heart rate", "Battery", "Step goal")
        WatchFace.TIMEWISE -> listOf("Date", "Battery", "Seconds")
        WatchFace.TIMEWISE_DARK -> listOf("Date", "Battery", "Seconds")
        WatchFace.DUSK -> listOf("Hour shadow", "Minute hand")
        WatchFace.SIGNAL -> listOf("Animated", "Date", "Steps", "Heart rate", "Battery", "Seconds")
        WatchFace.SIGNAL_DARK -> listOf("Animated", "Date", "Steps", "Heart rate", "Battery", "Seconds")
        WatchFace.TURBO_C_DETAILED -> listOf("Date", "Steps", "Calories", "Distance", "Heart rate", "Step goal", "Battery")
        WatchFace.NIXIE -> listOf("Animated", "Date", "Steps", "Heart rate", "Battery", "Step goal")
        WatchFace.GREEN_LCD -> listOf("Date", "Steps", "Heart rate", "Battery", "Step goal")
        WatchFace.CASIO_DIGITAL -> listOf("Date", "Weekday", "Seconds", "Steps", "Heart rate", "Battery")
        WatchFace.CASIO_WORLD -> listOf("Animated", "Date", "Weekday", "Seconds")
        WatchFace.EXCEL -> listOf("Date", "Steps", "Heart rate", "Battery", "Step goal")
        WatchFace.SNAKE -> listOf("Animated", "Seconds snake", "Date", "Steps", "Heart rate", "Battery", "Step goal")
        WatchFace.PAC_MAN -> listOf("Animated", "Seconds", "Date", "Steps", "Heart rate", "Battery", "Distance", "Calories")
        WatchFace.CHRISTMAS -> listOf("Animated", "Date", "Days to Christmas", "Steps", "Heart rate", "Battery")
        WatchFace.LOFI -> listOf("Animated", "Date", "Heart rate", "Steps", "Step goal")
        WatchFace.NOKIA -> listOf("Date", "Steps", "Heart rate", "Battery")
        WatchFace.STARLIT -> listOf("Animated", "Date")
        WatchFace.DOT_PILLS -> listOf("Animated", "Seconds", "Date", "Heart rate", "Steps", "Step goal", "Distance", "Battery")
        WatchFace.MECHANICAL -> listOf("Animated", "Hands", "Moving gears", "Date", "Steps", "Heart rate", "Battery")
        WatchFace.TOURBILLON -> listOf("Animated", "Hands", "Moving gears", "Date")
        WatchFace.CYLINDER -> listOf("Animated", "Rolling digits", "Moving gears", "Seconds", "Date")
        WatchFace.MANDALA -> listOf("Animated", "Seconds", "Date")
    }

/** Readable text on top of an accent colour. */
private fun onAccent(color: Color) = if (color.luminance() > 0.35f) Ink else Color.White

@Composable
fun accentButtonColors(color: Color) = ButtonDefaults.buttonColors(
    containerColor = color,
    contentColor = onAccent(color),
    disabledContainerColor = Surface2,
    disabledContentColor = TextMuted,
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun DetailScreen(
    model: CompanionViewModel,
    start: WatchFace,
    onBack: () -> Unit,
    onShown: (WatchFace) -> Unit,
) {
    val faces = WatchFace.browseOrder
    val pager = rememberPagerState(initialPage = faces.indexOf(start)) { faces.size }
    LaunchedEffect(pager.currentPage) { onShown(faces[pager.currentPage]) }
    val face = faces[pager.currentPage]
    val accent = model.accent(face)
    val tint by animateColorAsState(Color(accent.color), tween(450), label = "tint")
    var ambient by rememberSaveable { mutableStateOf(false) }

    Column(
        Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(0f to tint.copy(alpha = 0.16f), 0.55f to Ink))
            .statusBarsPadding(),
    ) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            BackButton(onBack)
            Spacer(Modifier.weight(1f))
            ConnectionPill(model.link)
        }
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            HorizontalPager(pager, Modifier.fillMaxWidth()) { page ->
                val paged = faces[page]
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    WatchMockup(
                        paged,
                        model.accent(paged).color,
                        Modifier.widthIn(max = 320.dp).fillMaxWidth(0.76f),
                        ambient = ambient,
                    )
                }
            }
            PageDots(faces.size, pager.currentPage, tint)
            Text(
                face.category.title.uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = TextMuted,
                modifier = Modifier.padding(top = 14.dp),
            )
            Text(face.title, style = MaterialTheme.typography.displaySmall)
            Text(
                face.about,
                style = MaterialTheme.typography.bodyLarge,
                color = TextMuted,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 32.dp, vertical = 6.dp),
            )

            SectionLabel("${face.optionKind.uppercase()} · ${accent.name.uppercase()}")
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                face.accents.forEach { option ->
                    Swatch(face, option, selected = option == accent) { model.selectAccent(face, option) }
                }
            }

            SectionLabel("DISPLAY")
            Segmented(listOf("Normal", "Always-on"), if (ambient) 1 else 0) { ambient = it == 1 }

            SectionLabel("ON THIS FACE")
            FlowRow(
                Modifier.padding(horizontal = 24.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                face.readings.forEach { reading ->
                    Text(
                        reading,
                        style = MaterialTheme.typography.labelMedium,
                        modifier = Modifier
                            .background(Surface1, CircleShape)
                            .border(1.dp, Hairline, CircleShape)
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                    )
                }
            }
            Spacer(Modifier.height(24.dp))
        }
        SetBar(model, face, accent)
    }
}

/** The notice from the last attempt and the main action. */
@Composable
private fun SetBar(model: CompanionViewModel, face: WatchFace, accent: Accent) {
    val link = model.link
    val installed = (link as? Link.Connected)?.watch?.installed
    val sending = model.sending
    val sendingThis = sending?.faceId == face.id
    val isOnWatch = installed?.faceId == face.id && installed.accent == accent.name && installed.active
    val notice = model.notice?.takeIf { it.faceId == face.id }

    Column(
        Modifier.fillMaxWidth().background(Ink).navigationBarsPadding().padding(horizontal = 20.dp, vertical = 12.dp),
    ) {
        AnimatedVisibility(notice != null) {
            if (notice != null) NoticeCard(notice)
        }
        Button(
            onClick = { model.setOnWatch(face) },
            enabled = link is Link.Connected && sending == null && !isOnWatch,
            colors = accentButtonColors(Color(accent.color)),
            modifier = Modifier.fillMaxWidth().height(56.dp),
        ) {
            if (sendingThis) {
                CircularProgressIndicator(Modifier.size(20.dp), color = TextMuted, strokeWidth = 2.dp)
                Spacer(Modifier.width(12.dp))
            }
            Text(
                when {
                    sendingThis -> "Sending to watch…"
                    isOnWatch -> "✓  On your watch"
                    link !is Link.Connected -> "Connect your watch to set this face"
                    installed?.faceId == face.id && installed.accent != accent.name -> "Apply ${accent.name} on watch"
                    else -> "Set on watch"
                },
                style = MaterialTheme.typography.labelLarge,
            )
        }
    }
}

@Composable
private fun NoticeCard(notice: Notice) {
    val color = when (notice.tone) {
        Tone.SUCCESS -> Mint
        Tone.ATTENTION -> Amber
        Tone.ERROR -> Coral
    }
    Row(
        Modifier
            .fillMaxWidth()
            .padding(bottom = 12.dp)
            .background(color.copy(alpha = 0.12f), RoundedCornerShape(18.dp))
            .border(1.dp, color.copy(alpha = 0.4f), RoundedCornerShape(18.dp))
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(8.dp).background(color, CircleShape))
        Spacer(Modifier.width(12.dp))
        Text(notice.text, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun BackButton(onClick: () -> Unit) {
    Box(
        Modifier
            .size(44.dp)
            .clip(CircleShape)
            .background(Surface1)
            .border(1.dp, Hairline, CircleShape)
            .clickable(role = Role.Button, onClick = onClick)
            .semantics { contentDescription = "Back" },
        contentAlignment = Alignment.Center,
    ) {
        Canvas(Modifier.size(16.dp)) {
            val tip = Offset(size.width * 0.28f, size.height / 2)
            val stroke = 2.dp.toPx()
            drawLine(TextPrimary, tip, Offset(size.width * 0.68f, size.height * 0.12f), stroke, StrokeCap.Round)
            drawLine(TextPrimary, tip, Offset(size.width * 0.68f, size.height * 0.88f), stroke, StrokeCap.Round)
        }
    }
}

@Composable
private fun PageDots(count: Int, current: Int, color: Color) {
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        repeat(count) { index ->
            val width by animateDpAsState(if (index == current) 22.dp else 6.dp, label = "dot")
            Box(Modifier.size(width, 6.dp).background(if (index == current) color else Hairline, CircleShape))
        }
    }
}

@Composable
private fun SectionLabel(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.labelSmall,
        color = TextMuted,
        modifier = Modifier.padding(top = 22.dp, bottom = 10.dp),
    )
}

@Composable
private fun Swatch(face: WatchFace, accent: Accent, selected: Boolean, onClick: () -> Unit) {
    val assets = LocalContext.current.assets
    val picture = remember(face, accent) {
        if (!face.hasPictures) null
        else assets.open(face.pictureAsset(accent)).use { BitmapFactory.decodeStream(it) }.asImageBitmap()
    }
    Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier
            .size(52.dp)
            .clip(CircleShape)
            .clickable(role = Role.RadioButton, onClick = onClick)
            .border(2.dp, if (selected) TextPrimary else Color.Transparent, CircleShape)
            .semantics {
                this.selected = selected
                contentDescription = "${accent.name} ${face.optionKind}"
            },
    ) {
        if (picture != null) {
            Image(picture, contentDescription = null, modifier = Modifier.size(42.dp).clip(CircleShape))
        } else {
            Box(Modifier.size(38.dp).background(Color(accent.color), CircleShape))
        }
    }
}

@Composable
private fun Segmented(options: List<String>, selected: Int, onSelect: (Int) -> Unit) {
    Row(Modifier.background(Surface1, CircleShape).border(1.dp, Hairline, CircleShape).padding(4.dp)) {
        options.forEachIndexed { index, label ->
            val on = index == selected
            Text(
                label,
                style = MaterialTheme.typography.labelMedium,
                color = if (on) Ink else TextMuted,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .width(120.dp)
                    .clip(CircleShape)
                    .background(if (on) TextPrimary else Color.Transparent)
                    .clickable(role = Role.Tab) { onSelect(index) }
                    .semantics { this.selected = on }
                    .padding(vertical = 10.dp),
            )
        }
    }
}
