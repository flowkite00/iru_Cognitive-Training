package com.s14p31s201.eroun.vision

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class FaceLandmarksStatusModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "FaceLandmarksStatus"

  @ReactMethod
  fun getStatus(promise: Promise) {
    val status =
      if (reactContext.applicationContext.assetExists("face_landmarker.task")) {
        "model-available"
      } else {
        "model-unavailable"
      }

    promise.resolve(status)
  }
}
