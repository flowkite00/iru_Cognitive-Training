package com.studenttabletapp.vision

import android.content.Context
import android.os.SystemClock
import androidx.camera.core.ImageProxy
import com.google.mediapipe.framework.image.MPImage
import com.google.mediapipe.framework.image.MediaImageBuilder
import com.google.mediapipe.tasks.components.containers.Category
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarker
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarkerResult
import com.margelo.nitro.camera.public.NativeFrame
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.max

class FaceLandmarksFrameProcessorPlugin(
  options: Map<String, Any>? = null,
) {
  private val modelAssetPath = options.stringValue("modelAssetPath") ?: DEFAULT_MODEL_ASSET
  private val maxFaces = options.intValue("maxFaces") ?: 1
  private val minFaceDetectionConfidence = options.floatValue("minFaceDetectionConfidence") ?: 0.5f
  private val minFacePresenceConfidence = options.floatValue("minFacePresenceConfidence") ?: 0.5f
  private val minTrackingConfidence = options.floatValue("minTrackingConfidence") ?: 0.5f
  private val outputBlendshapes = options.booleanValue("outputBlendshapes") ?: true
  private val outputFacialTransformationMatrixes =
    options.booleanValue("outputFacialTransformationMatrixes") ?: true

  private val inFlight = AtomicBoolean(false)
  private val latestResult = AtomicReference<Map<String, Any>>(emptyResult("initializing"))
  private val latestError = AtomicReference<String?>(null)
  private var landmarker: FaceLandmarker? = null
  private var lastTimestampMs = 0L

  fun callback(frame: NativeFrame, arguments: Map<String, Any>? = null): Map<String, Any> {
    val imageProxy = frame.image
    val mediaImage = imageProxy.image

    if (mediaImage == null) {
      return emptyResult("no-image", "Frame did not expose a MediaImage.")
    }

    val activeLandmarker = ensureLandmarker()
      ?: return emptyResult("model-unavailable", latestError.get()) +
        frameMetadata(imageProxy, false, nextTimestampMs(imageProxy))

    val timestampMs = nextTimestampMs(imageProxy)
    val accepted = inFlight.compareAndSet(false, true)

    if (accepted) {
      try {
        val mpImage =
          MediaImageBuilder(mediaImage)
            .setRotationDegrees(imageProxy.imageInfo.rotationDegrees)
            .build()
        activeLandmarker.detectAsync(mpImage, timestampMs)
      } catch (error: RuntimeException) {
        inFlight.set(false)
        latestError.set(error.message ?: error.javaClass.simpleName)
      }
    }

    return latestResult.get() +
      frameMetadata(imageProxy, accepted, timestampMs) +
      mapOf("modelAssetPath" to modelAssetPath)
  }

  private fun ensureLandmarker(): FaceLandmarker? {
    landmarker?.let {
      return it
    }

    val context = applicationContext
    if (context == null) {
      latestError.set("React application context is not ready.")
      return null
    }

    if (!context.assetExists(modelAssetPath)) {
      latestError.set("Missing face_landmarker.task")
      return null
    }

    return try {
      val options =
        FaceLandmarker.FaceLandmarkerOptions.builder()
          .setBaseOptions(BaseOptions.builder().setModelAssetPath(modelAssetPath).build())
          .setRunningMode(RunningMode.LIVE_STREAM)
          .setNumFaces(maxFaces)
          .setMinFaceDetectionConfidence(minFaceDetectionConfidence)
          .setMinFacePresenceConfidence(minFacePresenceConfidence)
          .setMinTrackingConfidence(minTrackingConfidence)
          .setOutputFaceBlendshapes(outputBlendshapes)
          .setOutputFacialTransformationMatrixes(outputFacialTransformationMatrixes)
          .setResultListener { result: FaceLandmarkerResult, _: MPImage ->
            latestResult.set(result.toBridgeMap())
            latestError.set(null)
            inFlight.set(false)
          }
          .setErrorListener { error: RuntimeException ->
            latestError.set(error.message ?: error.javaClass.simpleName)
            inFlight.set(false)
          }
          .build()

      FaceLandmarker.createFromOptions(context, options).also {
        landmarker = it
      }
    } catch (error: RuntimeException) {
      latestError.set(error.message ?: error.javaClass.simpleName)
      null
    }
  }

  private fun frameMetadata(
    imageProxy: ImageProxy,
    accepted: Boolean,
    timestampMs: Long,
  ): Map<String, Any> =
    mapOf(
      "accepted" to accepted,
      "inputTimestampMs" to timestampMs,
      "frameWidth" to imageProxy.width,
      "frameHeight" to imageProxy.height,
    )

  private fun nextTimestampMs(imageProxy: ImageProxy): Long {
    val imageTimestampMs = imageProxy.imageInfo.timestamp / NANOS_PER_MILLISECOND
    val fallbackTimestampMs = SystemClock.elapsedRealtimeNanos() / NANOS_PER_MILLISECOND
    val candidate = max(imageTimestampMs, fallbackTimestampMs)
    val next = max(candidate, lastTimestampMs + 1)
    lastTimestampMs = next
    return next
  }

  private fun FaceLandmarkerResult.toBridgeMap(): Map<String, Any> {
    val blendshapes =
      if (faceBlendshapes().isPresent) {
        faceBlendshapes().get().map { categories -> categories.toBridgeMap() }
      } else {
        emptyList()
      }
    val transformationMatrixes =
      if (facialTransformationMatrixes().isPresent) {
        facialTransformationMatrixes().get().map { matrix -> matrix.map { it.toDouble() } }
      } else {
        emptyList()
      }

    val faces =
      faceLandmarks().mapIndexed { index, landmarks ->
        mapOf(
          "index" to index,
          "landmarks" to
            landmarks.map { landmark ->
              mapOf("x" to landmark.x(), "y" to landmark.y(), "z" to landmark.z())
            },
          "blendshapes" to blendshapes.getOrElse(index) { emptyMap<String, Double>() },
          "facialTransformationMatrix" to
            transformationMatrixes.getOrElse(index) { emptyList<Double>() },
        )
      }

    return mapOf(
      "status" to "ok",
      "timestampMs" to timestampMs(),
      "faceCount" to faces.size,
      "faces" to faces,
    )
  }

  private fun List<Category>.toBridgeMap(): Map<String, Double> =
    associate { category -> category.categoryName() to category.score().toDouble() }

  private fun emptyResult(status: String, error: String? = null): Map<String, Any> =
    mapOf(
      "status" to status,
      "faceCount" to 0,
      "faces" to emptyList<Map<String, Any>>(),
      "error" to (error ?: ""),
    )

  companion object {
    private const val DEFAULT_MODEL_ASSET = "face_landmarker.task"
    private const val NANOS_PER_MILLISECOND = 1_000_000L
    private var applicationContext: Context? = null

    fun configure(context: Context) {
      applicationContext = context.applicationContext
    }
  }
}

private fun Map<String, Any>?.stringValue(name: String): String? = this?.get(name) as? String

private fun Map<String, Any>?.booleanValue(name: String): Boolean? = this?.get(name) as? Boolean

private fun Map<String, Any>?.intValue(name: String): Int? =
  when (val value = this?.get(name)) {
    is Number -> value.toInt()
    else -> null
  }

private fun Map<String, Any>?.floatValue(name: String): Float? =
  when (val value = this?.get(name)) {
    is Number -> value.toFloat()
    else -> null
  }

internal fun Context.assetExists(assetPath: String): Boolean =
  try {
    assets.open(assetPath).use { true }
  } catch (_: Exception) {
    false
  }
