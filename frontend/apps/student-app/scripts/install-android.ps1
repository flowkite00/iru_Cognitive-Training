$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$apk = Join-Path $projectRoot "android\app\build\outputs\apk\debug\app-debug.apk"
$packageName = "com.s14p31s201.studentapp"

function Resolve-AdbPath {
  $candidatePaths = @()

  if ($env:ANDROID_HOME) {
    $candidatePaths += Join-Path $env:ANDROID_HOME "platform-tools\adb.exe"
  }
  if ($env:ANDROID_SDK_ROOT) {
    $candidatePaths += Join-Path $env:ANDROID_SDK_ROOT "platform-tools\adb.exe"
  }
  if ($env:LOCALAPPDATA) {
    $candidatePaths += Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
  }

  foreach ($candidate in $candidatePaths) {
    if (Test-Path -LiteralPath $candidate) {
      return $candidate
    }
  }

  $pathAdb = Get-Command "adb.exe" -ErrorAction SilentlyContinue
  if ($pathAdb) {
    return $pathAdb.Source
  }

  throw "adb.exe not found. Set ANDROID_HOME or ANDROID_SDK_ROOT, or add adb.exe to PATH."
}

$adb = Resolve-AdbPath

if (-not (Test-Path -LiteralPath $adb)) {
  throw "adb.exe not found at $adb"
}

if (-not (Test-Path -LiteralPath $apk)) {
  throw "Debug APK not found. Run npm run android:build first."
}

& $adb install -r -d --no-streaming $apk
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb shell am force-stop $packageName
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb shell monkey -p $packageName -c android.intent.category.LAUNCHER 1
exit $LASTEXITCODE
