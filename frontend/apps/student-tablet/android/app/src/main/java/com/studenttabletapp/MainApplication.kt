package com.studenttabletapp

import android.app.Application
import android.util.Log
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactPackage
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          addVisionCameraFrameProcessorPackageIfPresent()
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }

  private fun MutableList<ReactPackage>.addVisionCameraFrameProcessorPackageIfPresent() {
    try {
      val packageClass =
        Class.forName("com.studenttabletapp.vision.FaceLandmarksFrameProcessorPackage")
      add(packageClass.getDeclaredConstructor().newInstance() as ReactPackage)
    } catch (error: ClassNotFoundException) {
      Log.d("StudentTabletApp", "VisionCamera face landmarks package is not on this build.")
    } catch (error: ReflectiveOperationException) {
      Log.w("StudentTabletApp", "Unable to register VisionCamera face landmarks package.", error)
    } catch (error: LinkageError) {
      Log.w("StudentTabletApp", "VisionCamera face landmarks package is incompatible.", error)
    }
  }
}
