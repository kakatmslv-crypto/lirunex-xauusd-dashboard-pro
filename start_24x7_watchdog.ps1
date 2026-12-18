$ErrorActionPreference = "SilentlyContinue"
$Root = $PSScriptRoot
$ServerPy = Join-Path $Root "web\server.py"
$LockFile = Join-Path $Root ".watchdog_24x7.lock"

# Single-instance mutex so multiple watchdogs never collide
$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, "Local\LirunexDashboard24x7Watchdog", [ref]$createdNew)
if (-not $createdNew) {
    exit 0
}

function Get-PythonExe {
    $candidates = @(
        "C:\Users\HP\AppData\Local\Programs\Python\Python314\pythonw.exe",
        "C:\Users\HP\AppData\Local\Programs\Python\Python314\python.exe"
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) { return $c }
    }
    $cmdW = Get-Command pythonw.exe -ErrorAction SilentlyContinue
    if ($cmdW) { return $cmdW.Source }
    $cmdP = Get-Command python.exe -ErrorAction SilentlyContinue
    if ($cmdP) { return $cmdP.Source }
    return "python"
}

try {
    while ($true) {
        $listening = Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue
        if (-not $listening) {
            $py = Get-PythonExe
            $psi = New-Object System.Diagnostics.ProcessStartInfo
            $psi.FileName = $py
            $psi.Arguments = "`"$ServerPy`" --host 127.0.0.1 --port 8765"
            $psi.WorkingDirectory = $Root
            $psi.CreateNoWindow = $true
            $psi.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Hidden
            $psi.UseShellExecute = $false
            [System.Diagnostics.Process]::Start($psi) | Out-Null
            Set-Content -Path $LockFile -Value (Get-Date -Format "o")
        }
        Start-Sleep -Seconds 5
    }
} finally {
    if ($mutex) { $mutex.ReleaseMutex(); $mutex.Dispose() }
}
