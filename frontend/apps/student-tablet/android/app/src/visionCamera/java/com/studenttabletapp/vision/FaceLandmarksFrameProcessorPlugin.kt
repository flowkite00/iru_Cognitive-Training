package com.studenttabletapp.vision

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import android.os.SystemClock
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.framework.image.MediaImageBuilder
import com.google.mediapipe.tasks.components.containers.Category
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarker
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarkerResult
import com.mrousavy.camera.frameprocessors.Frame
import com.mrousavy.camera.frameprocessors.FrameProcessorPlugin
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.max

class FaceLandmarksFrameProcessorPlugin(
  options: Map<String, Any>? = null,
) : FrameProcessorPlugin() {
  private val modelAssetPath = options.stringValue("modelAssetPath") ?: DEFAULT_MODEL_ASSET
  private val maxFaces = options.intValue("maxFaces") ?: 1
  private val minFaceDetectionConfidence = options.floatValue("minFaceDetectionConfidence") ?: 0.5f
  private val minFacePresenceConfidence = options.floatValue("minFacePresenceConfidence") ?: 0.5f
  private val minTrackingConfidence = options.floatValue("minTrackingConfidence") ?: 0.5f
  private val outputBlendshapes = options.booleanValue("outputBlendshapes") ?: true
  private val outputFacialTransformationMatrixes =
    options.booleanValue("outputFacialTransformationMatrixes") ?: true

  private val latestError = AtomicReference<String?>(null)
  private var landmarker: FaceLandmarker? = null
  private var lastTimestampMs = 0L

  override fun callback(frame: Frame, params: Map<String, Any>?): Map<String, Any> {
    val mediaImage =
      try {
        frame.image
      } catch (error: RuntimeException) {
        return mapOf(
          "payloadJson" to
            emptyResultJson(
              "no-image",
              error.message ?: "Frame did not expose a MediaImage.",
            ),
        )
      }

    val activeLandmarker = ensureLandmarker()
      ?: return mapOf(
        "payloadJson" to
          emptyResultJson(
            "model-unavailable",
            latestError.get(),
            frameMetadata(frame, false, nextTimestampMs(frame)),
            modelAssetPath,
          ),
      )

    val timestampMs = nextTimestampMs(frame)

    return try {
      val mpImage =
        buildUprightMpImage(frame)
      val result = activeLandmarker.detectForVideo(mpImage, timestampMs)
      latestError.set(null)
      mapOf(
        "payloadJson" to
          result.toBridgeJson(frameMetadata(frame, true, timestampMs), modelAssetPath),
      )
    } catch (error: RuntimeException) {
      latestError.set(error.message ?: error.javaClass.simpleName)
      mapOf(
        "payloadJson" to
          emptyResultJson(
            "error",
            latestError.get(),
            frameMetadata(frame, false, timestampMs),
            modelAssetPath,
          ),
      )
    }
  }

  private fun buildUprightMpImage(frame: Frame) =
    try {
      val imageProxy = frame.imageProxy
      val rotationDegrees = imageProxy.imageInfo.rotationDegrees
      val bitmap = imageProxy.toBitmap()
      val uprightBitmap = bitmap.rotate(rotationDegrees)

      BitmapImageBuilder(uprightBitmap)
        .build()
    } catch (_: RuntimeException) {
      MediaImageBuilder(frame.image)
        .build()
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
          .setRunningMode(RunningMode.VIDEO)
          .setNumFaces(maxFaces)
          .setMinFaceDetectionConfidence(minFaceDetectionConfidence)
          .setMinFacePresenceConfidence(minFacePresenceConfidence)
          .setMinTrackingConfidence(minTrackingConfidence)
          .setOutputFaceBlendshapes(outputBlendshapes)
          .setOutputFacialTransformationMatrixes(outputFacialTransformationMatrixes)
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
    frame: Frame,
    accepted: Boolean,
    timestampMs: Long,
  ): Map<String, Any> =
    mapOf(
      "accepted" to accepted,
      "inputTimestampMs" to timestampMs.toDouble(),
      "frameWidth" to frame.width.toDouble(),
      "frameHeight" to frame.height.toDouble(),
      "rotationDegrees" to frame.imageProxy.imageInfo.rotationDegrees.toDouble(),
    )

  private fun nextTimestampMs(frame: Frame): Long {
    val imageTimestampMs = frame.timestamp / NANOS_PER_MILLISECOND
    val fallbackTimestampMs = SystemClock.elapsedRealtimeNanos() / NANOS_PER_MILLISECOND
    val candidate = max(imageTimestampMs, fallbackTimestampMs)
    val next = max(candidate, lastTimestampMs + 1)
    lastTimestampMs = next
    return next
  }

  private fun FaceLandmarkerResult.toBridgeJson(
    metadata: Map<String, Any>,
    modelAssetPath: String,
  ): String {
    val blendshapes =
      if (faceBlendshapes().isPresent) {
        faceBlendshapes().get().map { categories -> categories.toBridgeJson() }
      } else {
        emptyList()
      }
    val transformationMatrixes =
      if (facialTransformationMatrixes().isPresent) {
        facialTransformationMatrixes().get().map { matrix ->
          JSONArray().apply {
            matrix.forEach { put(it.toDouble()) }
          }
        }
      } else {
        emptyList()
      }

    val faces = JSONArray()
    faceLandmarks().forEachIndexed { index, landmarks ->
      val points = JSONArray()
      landmarks.forEach { landmark ->
        points.put(
          JSONObject()
            .put("x", landmark.x().toDouble())
            .put("y", landmark.y().toDouble())
            .put("z", landmark.z().toDouble()),
        )
      }

      faces.put(
        JSONObject()
          .put("index", index.toDouble())
          .put("landmarks", points)
          .put("blendshapes", blendshapes.getOrElse(index) { JSONObject() })
          .put(
            "facialTransformationMatrix",
            transformationMatrixes.getOrElse(index) { JSONArray() },
          ),
      )
    }

    return JSONObject()
      .put("status", "ok")
      .put("timestampMs", timestampMs().toDouble())
      .put("faceCount", faceLandmarks().size.toDouble())
      .put("faces", faces)
      .putMetadata(metadata)
      .put("modelAssetPath", modelAssetPath)
      .toString()
  }

  private fun List<Category>.toBridgeJson(): JSONObject =
    JSONObject().apply {
      forEach { category ->
        put(category.categoryName(), category.score().toDouble())
      }
    }

  private fun emptyResultJson(
    status: String,
    error: String? = null,
    metadata: Map<String, Any> = emptyMap(),
    modelAssetPath: String = DEFAULT_MODEL_ASSET,
  ): String =
    JSONObject()
      .put("status", status)
      .put("faceCount", 0.0)
      .put("faces", JSONArray())
      .put("error", error ?: "")
      .putMetadata(metadata)
      .put("modelAssetPath", modelAssetPath)
      .toString()

  private fun JSONObject.putMetadata(metadata: Map<String, Any>): JSONObject {
    metadata.forEach { (key, value) -> put(key, value) }
    return this
  }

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

private fun Bitmap.rotate(rotationDegrees: Int): Bitmap {
  val normalizedDegrees = ((rotationDegrees % 360) + 360) % 360
  if (normalizedDegrees == 0) {
    return this
  }

  val matrix = Matrix().apply {
    postRotate(normalizedDegrees.toFloat())
  }

  return Bitmap.createBitmap(this, 0, 0, width, height, matrix, true)
}
