param(
  [Parameter(Mandatory = $true)][string]$Exe,
  [string]$Out = "$env:TEMP\sirw-window.png",
  [int]$WaitSeconds = 14
)

Add-Type -AssemblyName System.Drawing

Add-Type @"
using System;
using System.Runtime.InteropServices;
public class Win32Window {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hWnd, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@

[Win32Window]::SetProcessDPIAware() | Out-Null

$proc = Start-Process -FilePath $Exe -PassThru
$hwnd = [IntPtr]::Zero
for ($i = 0; $i -lt ($WaitSeconds * 4); $i++) {
  Start-Sleep -Milliseconds 250
  $proc.Refresh()
  if ($proc.HasExited) { Write-Output "EXITED code=$($proc.ExitCode)"; exit 1 }
  if ($proc.MainWindowHandle -ne [IntPtr]::Zero) { $hwnd = $proc.MainWindowHandle; break }
}
if ($hwnd -eq [IntPtr]::Zero) { Write-Output "NO_WINDOW pid=$($proc.Id)"; exit 2 }

Start-Sleep -Seconds 5

$rect = New-Object Win32Window+RECT
[Win32Window]::GetWindowRect($hwnd, [ref]$rect) | Out-Null
$width = $rect.Right - $rect.Left
$height = $rect.Bottom - $rect.Top
$proc.Refresh()

Write-Output "PID=$($proc.Id) TITLE=$($proc.MainWindowTitle) SIZE=${width}x${height} WS_MB=$([math]::Round($proc.WorkingSet64 / 1MB, 1))"

# PrintWindow renders the window even when another app holds the foreground.
$bmp = New-Object System.Drawing.Bitmap $width, $height
$gfx = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $gfx.GetHdc()
$ok = [Win32Window]::PrintWindow($hwnd, $hdc, 2)
$gfx.ReleaseHdc($hdc)
$gfx.Dispose()

if (-not $ok) {
  [Win32Window]::SetForegroundWindow($hwnd) | Out-Null
  Start-Sleep -Seconds 1
  $gfx2 = [System.Drawing.Graphics]::FromImage($bmp)
  $gfx2.CopyFromScreen($rect.Left, $rect.Top, 0, 0, $bmp.Size)
  $gfx2.Dispose()
  Write-Output "PRINTWINDOW=failed, used screen copy"
} else {
  Write-Output "PRINTWINDOW=ok"
}

$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Output "SHOT=$Out"

Start-Sleep -Seconds 2
$proc.Refresh()
Write-Output "ALIVE=$(-not $proc.HasExited)"
