package com.s14p31s201.eroun.vision

import android.content.Context
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
import com.mrousavy.camera.frameprocessors.FrameProcessorPluginRegistry

class FaceLandmarksFrameProcessorPackage @JvmOverloads constructor(
  private val applicationContext: Context? = null,
) : ReactPackage {
  init {
    applicationContext?.let(FaceLandmarksFrameProcessorPlugin::configure)
    registerFaceLandmarksFrameProcessor()
  }

  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    FaceLandmarksFrameProcessorPlugin.configure(reactContext.applicationContext)
    registerFaceLandmarksFrameProcessor()
    return listOf(FaceLandmarksStatusModule(reactContext))
  }

  override fun createViewManagers(
    reactContext: ReactApplicationContext,
  ): List<ViewManager<*, *>> = emptyList()

  private fun registerFaceLandmarksFrameProcessor() {
    try {
      FrameProcessorPluginRegistry.addFrameProcessorPlugin(
        "FaceLandmarksFrameProcessorPlugin",
      ) { _, options ->
        FaceLandmarksFrameProcessorPlugin(options)
      }
    } catch (_: AssertionError) {
      // Fast refresh or app recreation can try to register the same plugin twice.
    }
  }
}
