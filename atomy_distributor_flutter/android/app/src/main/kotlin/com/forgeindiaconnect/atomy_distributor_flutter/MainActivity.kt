package com.forgeindiaconnect.atomy_distributor_flutter

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.sin

class MainActivity : FlutterActivity() {
    @Volatile
    private var activeTrack: AudioTrack? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            "fic_partner/alert_sound"
        ).setMethodCallHandler { call, result ->
            when (call.method) {
                "playAlert" -> {
                    val alertType = call.argument<String>("type") ?: "order"
                    playSynthesizedChime(alertType)
                    result.success(true)
                }
                "stopAlert" -> {
                    stopChime()
                    result.success(true)
                }
                else -> result.notImplemented()
            }
        }
    }

    private data class ChimeNote(val freq: Double, val startSec: Double, val durSec: Double)

    private fun playSynthesizedChime(alertType: String) {
        stopChime()
        thread(start = true) {
            try {
                val sampleRate = 44100
                val isSupport = alertType == "support"
                val notes = if (isSupport) {
                    listOf(
                        ChimeNote(880.0, 0.00, 0.16),
                        ChimeNote(1174.66, 0.12, 0.28),
                        ChimeNote(880.0, 0.38, 0.16),
                        ChimeNote(1174.66, 0.50, 0.40)
                    )
                } else {
                    listOf(
                        ChimeNote(659.25, 0.00, 0.55),
                        ChimeNote(830.61, 0.12, 0.55),
                        ChimeNote(987.77, 0.24, 0.60),
                        ChimeNote(1318.51, 0.36, 0.95),
                        ChimeNote(830.61, 0.55, 0.45),
                        ChimeNote(987.77, 0.67, 0.50),
                        ChimeNote(1318.51, 0.79, 0.55),
                        ChimeNote(1661.22, 0.91, 1.10)
                    )
                }

                val totalSec = notes.maxOf { it.startSec + it.durSec }
                val totalSamples = (totalSec * sampleRate).toInt()
                val pcm = ShortArray(totalSamples)

                for (i in 0 until totalSamples) {
                    val t = i.toDouble() / sampleRate
                    var mix = 0.0
                    for (n in notes) {
                        if (t >= n.startSec && t < n.startSec + n.durSec) {
                            val localT = t - n.startSec
                            val attack = min(1.0, localT / 0.02)
                            val decay = exp(-5.2 * (localT / n.durSec))
                            val env = attack * decay * (if (isSupport) 0.55 else 0.45)

                            val phase = 2.0 * PI * n.freq * localT
                            val primary = if (isSupport) {
                                sin(phase)
                            } else {
                                // Triangle + sparkling 2nd harmonic matching website soundAlerts.js
                                val tri = 2.0 * abs(2.0 * ((n.freq * localT) - Math.floor(n.freq * localT + 0.5))) - 1.0
                                0.72 * tri + 0.28 * sin(phase * 2.0)
                            }
                            mix += primary * env
                        }
                    }
                    val clamped = mix.coerceIn(-0.95, 0.95)
                    pcm[i] = (clamped * Short.MAX_VALUE).toInt().toShort()
                }

                val track = AudioTrack.Builder()
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
                    )
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build()
                    )
                    .setBufferSizeInBytes(pcm.size * 2)
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .build()

                activeTrack = track
                track.write(pcm, 0, pcm.size)
                track.setNotificationMarkerPosition(pcm.size)
                track.setPlaybackPositionUpdateListener(object : AudioTrack.OnPlaybackPositionUpdateListener {
                    override fun onMarkerReached(t: AudioTrack?) {
                        stopChime()
                    }
                    override fun onPeriodicNotification(t: AudioTrack?) {}
                })
                track.play()
            } catch (_: Exception) {
                stopChime()
            }
        }
    }

    private fun stopChime() {
        val t = activeTrack
        activeTrack = null
        if (t != null) {
            try {
                if (t.playState == AudioTrack.PLAYSTATE_PLAYING) t.stop()
                t.release()
            } catch (_: Exception) {}
        }
    }

    override fun onDestroy() {
        stopChime()
        super.onDestroy()
    }
}
