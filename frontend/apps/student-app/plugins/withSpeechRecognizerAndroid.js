const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const RECORD_AUDIO_PERMISSION = 'android.permission.RECORD_AUDIO';
const PACKAGE_REGISTRATION = 'add(StudentSpeechRecognizerPackage())';

const speechRecognizerModuleSource = `package com.s14p31s201.eroun

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

class StudentSpeechRecognizerModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext), RecognitionListener {
  private val mainHandler = Handler(Looper.getMainLooper())
  private var recognizer: SpeechRecognizer? = null
  private var isListening = false
  private var stopPromise: Promise? = null

  override fun getName(): String = MODULE_NAME

  @ReactMethod
  fun isAvailable(promise: Promise) {
    promise.resolve(SpeechRecognizer.isRecognitionAvailable(reactContext))
  }

  @ReactMethod
  fun start(locale: String?, promise: Promise) {
    mainHandler.post {
      try {
        if (!SpeechRecognizer.isRecognitionAvailable(reactContext)) {
          promise.reject("STT_UNAVAILABLE", "Speech recognition is not available on this device.")
          return@post
        }

        if (isListening || stopPromise != null) {
          promise.reject("STT_BUSY", "Speech recognition is already active.")
          return@post
        }

        val activeRecognizer = recognizer ?: SpeechRecognizer.createSpeechRecognizer(reactContext).also {
          it.setRecognitionListener(this)
          recognizer = it
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
          putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
          putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale?.takeIf { it.isNotBlank() } ?: DEFAULT_LOCALE)
          putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
          putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
          putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, SPEECH_INPUT_MINIMUM_LENGTH_MS)
          putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, SPEECH_COMPLETE_SILENCE_MS)
          putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, SPEECH_POSSIBLY_COMPLETE_SILENCE_MS)
          putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, reactContext.packageName)
        }

        isListening = true
        activeRecognizer.startListening(intent)
        promise.resolve(null)
      } catch (error: Throwable) {
        isListening = false
        promise.reject("STT_START_FAILED", error.message, error)
      }
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    mainHandler.post {
      try {
        val activeRecognizer = recognizer

        if (activeRecognizer == null || !isListening) {
          promise.resolve(null)
          return@post
        }

        stopPromise?.resolve(null)
        stopPromise = promise
        activeRecognizer.stopListening()
      } catch (error: Throwable) {
        stopPromise = null
        promise.reject("STT_STOP_FAILED", error.message, error)
      }
    }
  }

  @ReactMethod
  fun cancel(promise: Promise) {
    mainHandler.post {
      try {
        recognizer?.cancel()
        isListening = false
        resolveStopPromise()
        promise.resolve(null)
      } catch (error: Throwable) {
        promise.reject("STT_CANCEL_FAILED", error.message, error)
      }
    }
  }

  override fun onReadyForSpeech(params: Bundle?) {
    sendEvent(EVENT_START, Arguments.createMap())
  }

  override fun onBeginningOfSpeech() = Unit

  override fun onRmsChanged(rmsdB: Float) = Unit

  override fun onBufferReceived(buffer: ByteArray?) = Unit

  override fun onEndOfSpeech() {
    sendEvent(EVENT_END, Arguments.createMap())
  }

  override fun onError(error: Int) {
    isListening = false
    sendEvent(
      EVENT_ERROR,
      Arguments.createMap().apply {
        putString("code", errorCodeToString(error))
        putString("message", errorMessage(error))
      },
    )
    resolveStopPromise()

    if (shouldRecreateRecognizerAfterError(error)) {
      destroyRecognizer()
    }
  }

  override fun onResults(results: Bundle?) {
    isListening = false
    sendTranscriptEvent(EVENT_RESULTS, results, true)
    resolveStopPromise()
  }

  override fun onPartialResults(partialResults: Bundle?) {
    sendTranscriptEvent(EVENT_PARTIAL_RESULTS, partialResults, false)
  }

  override fun onEvent(eventType: Int, params: Bundle?) = Unit

  override fun invalidate() {
    super.invalidate()
    mainHandler.post {
      destroyRecognizer()
      isListening = false
      resolveStopPromise()
    }
  }

  private fun destroyRecognizer() {
    recognizer?.destroy()
    recognizer = null
  }

  private fun resolveStopPromise() {
    stopPromise?.resolve(null)
    stopPromise = null
  }

  private fun shouldRecreateRecognizerAfterError(error: Int): Boolean =
    error == SpeechRecognizer.ERROR_AUDIO ||
      error == SpeechRecognizer.ERROR_CLIENT ||
      error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY

  private fun sendTranscriptEvent(eventName: String, bundle: Bundle?, isFinal: Boolean) {
    val matches = bundle?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty()
    val alternatives = Arguments.createArray()
    matches.forEach { alternatives.pushString(it) }

    sendEvent(
      eventName,
      Arguments.createMap().apply {
        putString("text", matches.firstOrNull().orEmpty())
        putArray("alternatives", alternatives)
        putBoolean("isFinal", isFinal)
      },
    )
  }

  private fun sendEvent(eventName: String, params: WritableMap) {
    if (!reactContext.hasActiveReactInstance()) {
      return
    }

    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(eventName, params)
  }

  private fun errorCodeToString(error: Int): String =
    when (error) {
      SpeechRecognizer.ERROR_AUDIO -> "AUDIO"
      SpeechRecognizer.ERROR_CLIENT -> "CLIENT"
      SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "INSUFFICIENT_PERMISSIONS"
      SpeechRecognizer.ERROR_NETWORK -> "NETWORK"
      SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "NETWORK_TIMEOUT"
      SpeechRecognizer.ERROR_NO_MATCH -> "NO_MATCH"
      SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "RECOGNIZER_BUSY"
      SpeechRecognizer.ERROR_SERVER -> "SERVER"
      SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "SPEECH_TIMEOUT"
      else -> "UNKNOWN"
    }

  private fun errorMessage(error: Int): String =
    when (error) {
      SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission was not granted."
      SpeechRecognizer.ERROR_NO_MATCH -> "Speech was not recognized."
      SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech input was detected."
      SpeechRecognizer.ERROR_NETWORK,
      SpeechRecognizer.ERROR_NETWORK_TIMEOUT,
      SpeechRecognizer.ERROR_SERVER,
      -> "Speech recognition service is unavailable."
      else -> "Speech recognition failed."
    }

  companion object {
    private const val MODULE_NAME = "StudentSpeechRecognizer"
    private const val DEFAULT_LOCALE = "ko-KR"
    private const val SPEECH_INPUT_MINIMUM_LENGTH_MS = 1_000
    private const val SPEECH_COMPLETE_SILENCE_MS = 1_500
    private const val SPEECH_POSSIBLY_COMPLETE_SILENCE_MS = 800
    private const val EVENT_START = "StudentSpeechRecognizerStart"
    private const val EVENT_END = "StudentSpeechRecognizerEnd"
    private const val EVENT_ERROR = "StudentSpeechRecognizerError"
    private const val EVENT_PARTIAL_RESULTS = "StudentSpeechRecognizerPartialResults"
    private const val EVENT_RESULTS = "StudentSpeechRecognizerResults"
  }
}
`;

const speechRecognizerPackageSource = `package com.s14p31s201.eroun

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class StudentSpeechRecognizerPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(StudentSpeechRecognizerModule(reactContext))

  override fun createViewManagers(
    reactContext: ReactApplicationContext,
  ): List<ViewManager<*, *>> = emptyList()
}
`;

const withSpeechRecognizerAndroid = config => {
  config = withAndroidManifest(config, modConfig => {
    const manifest = modConfig.modResults.manifest;
    manifest['uses-permission'] ??= [];

    const hasRecordAudioPermission = manifest['uses-permission'].some(
      permission => permission.$?.['android:name'] === RECORD_AUDIO_PERMISSION,
    );

    if (!hasRecordAudioPermission) {
      manifest['uses-permission'].push({
        $: {
          'android:name': RECORD_AUDIO_PERMISSION,
        },
      });
    }

    return modConfig;
  });

  return withDangerousMod(config, [
    'android',
    modConfig => {
      const packageName = modConfig.android?.package;

      if (!packageName) {
        throw new Error('android.package is required for withSpeechRecognizerAndroid.');
      }

      const packageDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app/src/main/java',
        ...packageName.split('.'),
      );
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, 'StudentSpeechRecognizerModule.kt'),
        speechRecognizerModuleSource,
      );
      fs.writeFileSync(
        path.join(packageDir, 'StudentSpeechRecognizerPackage.kt'),
        speechRecognizerPackageSource,
      );

      const mainApplicationPath = path.join(packageDir, 'MainApplication.kt');
      const mainApplicationSource = fs.readFileSync(mainApplicationPath, 'utf8');

      if (!mainApplicationSource.includes(PACKAGE_REGISTRATION)) {
        fs.writeFileSync(
          mainApplicationPath,
          mainApplicationSource.replace(
            'addVisionCameraFrameProcessorPackageIfPresent()',
            `addVisionCameraFrameProcessorPackageIfPresent()\n              ${PACKAGE_REGISTRATION}`,
          ),
        );
      }

      return modConfig;
    },
  ]);
};

module.exports = withSpeechRecognizerAndroid;
