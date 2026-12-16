# Offer cold pages of this lab's own isolated renderers back to Windows after
# boot. No persistent working-set limits and no changes to other browsers.
param([int]$BrowserId, [string]$RendererIds)
$ErrorActionPreference = 'Stop'
$browser = Get-Process -Id $BrowserId
if ($browser.ProcessName -notin 'msedge','chrome','headless_shell','chrome-headless-shell') { throw 'Unknown browser' }
Add-Type -TypeDefinition 'using System;
using System.Runtime.InteropServices;
public static class LabPages {
    [DllImport("psapi.dll")]
    public static extern bool EmptyWorkingSet(IntPtr process);
}'
foreach ($renderer in $RendererIds.Split(',')) {
    $number = [int]$renderer
    $p = Get-Process -Id $number -ErrorAction SilentlyContinue
    if (!$p -or $p.ProcessName -ne $browser.ProcessName -or $p.StartTime -lt $browser.StartTime) { continue }
    $info = Get-CimInstance Win32_Process -Filter "ProcessId = $number"
    if ($info.ParentProcessId -eq $BrowserId -and $info.CommandLine -match '--type=(renderer|gpu-process)\b') {
        [void][LabPages]::EmptyWorkingSet($p.Handle)
    }
}
