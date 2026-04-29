$ws = New-Object -ComObject WScript.Shell
$s = $ws.CreateShortcut("D:\AI\tools_ziyong\AIKnowledgeTool.lnk")
$s.TargetPath = "D:\AI\tools_ziyong\auto_analysis\release\win-unpacked\AIKnowledgeTool.exe"
$s.WorkingDirectory = "D:\AI\tools_ziyong\auto_analysis\release\win-unpacked"
$s.Save()
Write-Host "Shortcut created at D:\AI\tools_ziyong\AIKnowledgeTool.lnk"
