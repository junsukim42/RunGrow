package expo.modules.rungrowgps

import android.location.Location
import android.os.SystemClock
import java.util.UUID

// Commands and fused-location callbacks run on the Android main thread.
internal class GpsSession(
  // 테스트 모드: 차 안 시험용. 속도 제한을 풀고 정확도 기준을 낮춘다.
  var testMode: Boolean = false,
) {
  private enum class State { IDLE, RECORDING, PAUSED, STOPPED, INTERRUPTED }

  val id: String = UUID.randomUUID().toString()
  private var state = State.IDLE
  private var sessionStartedAt = 0L
  private var movingSince: Long? = null
  private var movingNanos = 0L
  private var lastSample: Location? = null
  private var lastAccepted: Location? = null
  private var sampleCount = 0
  private var acceptedCount = 0
  private var distanceMeters = 0.0
  private var firstFixMs: Double? = null
  private var message: String? = null
  private val points = mutableListOf<Map<String, Any>>()

  val isRecording: Boolean get() = state == State.RECORDING
  val isActive: Boolean get() = isRecording || state == State.PAUSED
  var onStateChanged: (() -> Unit)? = null

  fun start() {
    sessionStartedAt = SystemClock.elapsedRealtimeNanos()
    beginSegment(sessionStartedAt)
  }

  fun pause() {
    if (!isRecording) return
    endSegment()
    state = State.PAUSED
    onStateChanged?.invoke()
  }

  fun resume() {
    if (state == State.PAUSED) beginSegment(SystemClock.elapsedRealtimeNanos())
  }

  fun stop() {
    if (!isActive) return
    endSegment()
    state = State.STOPPED
    onStateChanged?.invoke()
  }

  fun interrupt(reason: String) {
    endSegment()
    state = State.INTERRUPTED
    message = reason
    onStateChanged?.invoke()
  }

  private fun beginSegment(now: Long) {
    movingSince = now
    state = State.RECORDING
    onStateChanged?.invoke()
  }

  private fun endSegment() {
    movingSince?.let { movingNanos += SystemClock.elapsedRealtimeNanos() - it }
    movingSince = null
    lastAccepted = null
  }

  fun record(sample: Location) {
    val segmentStart = movingSince ?: return
    val timestamp = sample.elapsedRealtimeNanos
    if (timestamp < segmentStart || timestamp <= (lastSample?.elapsedRealtimeNanos ?: 0L) ||
      !sample.hasAccuracy() || !sample.accuracy.isFinite() || sample.accuracy < 0 ||
      sample.latitude !in -90.0..90.0 || sample.longitude !in -180.0..180.0
    ) return

    lastSample = sample
    sampleCount++

    var accepted = sample.accuracy <= (if (testMode) 100f else 20f)
    val previous = lastAccepted
    if (accepted && previous != null) {
      val meters = sample.distanceTo(previous)
      val seconds = (timestamp - previous.elapsedRealtimeNanos) / 1e9
      if (testMode || meters / seconds <= 12) distanceMeters += meters else accepted = false
    }
    appendPoint(sample, accepted)
    if (!accepted) return

    lastAccepted = sample
    acceptedCount++
    if (firstFixMs == null) firstFixMs = (timestamp - sessionStartedAt) / 1e6
  }

  private fun appendPoint(sample: Location, accepted: Boolean) {
    val point = mutableMapOf<String, Any>(
      "t" to sample.time.toDouble(),
      "lat" to sample.latitude,
      "lng" to sample.longitude,
      "acc" to sample.accuracy.toDouble(),
      "accepted" to accepted,
    )
    if (sample.hasAltitude()) point["alt"] = sample.altitude
    if (sample.hasSpeed()) point["speed"] = sample.speed.toDouble()
    points.add(point)
  }

  fun recordedPoints(): List<Map<String, Any>> = points.toList()

  fun snapshot() = buildMap<String, Any> {
    val moving = movingSince?.let { SystemClock.elapsedRealtimeNanos() - it } ?: 0L
    put("status", state.name.lowercase())
    put("movingMs", (movingNanos + moving) / 1e6)
    put("distanceMeters", distanceMeters)
    put("sampleCount", sampleCount)
    put("acceptedCount", acceptedCount)
    firstFixMs?.let { put("firstFixMs", it) }
    lastSample?.let { put("accuracyMeters", it.accuracy.toDouble()) }
    message?.let { put("message", it) }
  }
}
