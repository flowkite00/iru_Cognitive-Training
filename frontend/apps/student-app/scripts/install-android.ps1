$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$adb = Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
$apk = Join-Path $projectRoot "android\app\build\outputs\apk\debug\app-debug.apk"
$packageName = "com.s14p31s201.studentapp"

if (-not (Test-Path -LiteralPath $adb)) {
  throw "adb.exe not found at $adb"
}

if (-not (Test-Path -LiteralPath $apk)) {
  throw "Debug APK not found. Run npm run android:build first."
}

& $adb install -r $apk
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb shell am force-stop $packageName
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb shell monkey -p $packageName -c android.intent.category.LAUNCHER 1
exit $LASTEXITCODE
