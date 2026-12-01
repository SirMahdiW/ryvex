# Signs the universal Tauri Android release APK.
#
# `tauri android build` emits an *unsigned* universal APK because no release
# keystore is configured in the generated Gradle project. This script aligns
# and signs that artifact so it can be installed on a device or attached to a
# GitHub release.
#
# Usage (from the repository root):
#   powershell -ExecutionPolicy Bypass -File scripts/sign-android-apk.ps1
#   powershell -ExecutionPolicy Bypass -File scripts/sign-android-apk.ps1 -Keystore C:\keys\my.jks
#
# The keystore is never committed. If it is missing the script creates it and
# prints the exact credentials, so keep the resulting file safe: every future
# update must be signed with the same key.

param(
    [string]$Apk = "src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk",
    [string]$Keystore = "src-tauri/keystore/tapseda-release.jks",
    [string]$Alias = "tapseda",
    [string]$StorePass = "tapseda-release-2026",
    [string]$Out = "dist-android/SirW-music-universal-release.apk"
)

$ErrorActionPreference = "Stop"

if (-not $env:ANDROID_HOME) {
    $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA "Android\Sdk"
}
if (-not $env:JAVA_HOME) {
    $env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot"
}

$buildTools = Get-ChildItem (Join-Path $env:ANDROID_HOME "build-tools") -Directory |
    Sort-Object { [version]$_.Name } -Descending |
    Select-Object -First 1
if (-not $buildTools) {
    throw "No Android build-tools found under $env:ANDROID_HOME\build-tools"
}

$zipalign = Join-Path $buildTools.FullName "zipalign.exe"
$apksigner = Join-Path $buildTools.FullName "apksigner.bat"
$keytool = Join-Path $env:JAVA_HOME "bin\keytool.exe"

foreach ($tool in @($zipalign, $apksigner, $keytool)) {
    if (-not (Test-Path $tool)) { throw "Missing tool: $tool" }
}
if (-not (Test-Path $Apk)) {
    throw "APK not found: $Apk (run 'npm run tauri android build' first)"
}

if (-not (Test-Path $Keystore)) {
    New-Item -ItemType Directory -Force -Path (Split-Path $Keystore) | Out-Null
    Write-Output "Creating release keystore at $Keystore"
    & $keytool -genkeypair -v `
        -keystore $Keystore `
        -alias $Alias `
        -keyalg RSA `
        -keysize 2048 `
        -validity 10000 `
        -storepass $StorePass `
        -keypass $StorePass `
        -dname "CN=SirW music, OU=TapSeda Player, O=SirMahdiW, L=Tehran, C=IR"
    if ($LASTEXITCODE -ne 0) { throw "keytool failed with exit code $LASTEXITCODE" }
}

$outDir = Split-Path $Out
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Force -Path $outDir | Out-Null }

$aligned = Join-Path $outDir "aligned-unsigned.apk"
Write-Output "Aligning $Apk"
& $zipalign -p -f 4 $Apk $aligned
if ($LASTEXITCODE -ne 0) { throw "zipalign failed with exit code $LASTEXITCODE" }

Write-Output "Signing $Out"
& $apksigner sign `
    --ks $Keystore `
    --ks-key-alias $Alias `
    --ks-pass "pass:$StorePass" `
    --key-pass "pass:$StorePass" `
    --v1-signing-enabled true `
    --v2-signing-enabled true `
    --v3-signing-enabled true `
    --out $Out `
    $aligned
if ($LASTEXITCODE -ne 0) { throw "apksigner failed with exit code $LASTEXITCODE" }
Remove-Item $aligned -Force

Write-Output "Verifying $Out"
& $apksigner verify --verbose --print-certs $Out
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed with exit code $LASTEXITCODE" }

$size = (Get-Item $Out).Length
Write-Output "SIGNED_APK=$((Resolve-Path $Out).Path)"
Write-Output "SIGNED_APK_BYTES=$size"
Write-Output "SIGNED_APK_SHA256=$((Get-FileHash $Out -Algorithm SHA256).Hash)"
