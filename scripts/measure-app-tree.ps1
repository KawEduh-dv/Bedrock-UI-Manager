param([int]$RootProcess)
$all=Get-CimInstance Win32_Process
$ids=[System.Collections.Generic.HashSet[int]]::new()
[void]$ids.Add($RootProcess)
do {
    $added=$false
    foreach($process in $all) {
        if($ids.Contains([int]$process.ParentProcessId) -and !$ids.Contains([int]$process.ProcessId)) {
            [void]$ids.Add([int]$process.ProcessId)
            $added=$true
        }
    }
} while($added)
$rows=@($all | Where-Object {$ids.Contains([int]$_.ProcessId)} | ForEach-Object {
    [PSCustomObject]@{pid=[int]$_.ProcessId;name=$_.Name;workingSetBytes=[double]$_.WorkingSetSize;privateBytes=[double]$_.PrivatePageCount;cpuMs=([double]$_.UserModeTime+[double]$_.KernelModeTime)/10000}
})
[PSCustomObject]@{processes=$rows;workingSetBytes=($rows|Measure-Object -Property workingSetBytes -Sum).Sum;privateBytes=($rows|Measure-Object -Property privateBytes -Sum).Sum;cpuMs=($rows|Measure-Object -Property cpuMs -Sum).Sum} | ConvertTo-Json -Depth 3 -Compress
