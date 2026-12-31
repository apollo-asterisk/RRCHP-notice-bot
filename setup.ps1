# レスコン更新お知らせbotを、このPCで30分おきに動くように登録する
$ErrorActionPreference = 'Stop'
$taskName = 'RRCHP-notice-bot'
$root = $PSScriptRoot
$dir = Join-Path $env:LOCALAPPDATA 'RRCHP-notice-bot'
$settings = Join-Path $dir 'settings.env'
$script = Join-Path $root 'src\local.js'

function Stop-Setup($message) {
    Write-Host ''
    Write-Host $message -ForegroundColor Red
    exit 1
}

$nodeCommand = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $nodeCommand) {
    Stop-Setup 'Node.js が入っていません。https://nodejs.org/ から「LTS」を入れて、もう一度 setup.cmd を開いてください。'
}
$node = $nodeCommand.Source
$version = [version]((& $node --version).TrimStart('v'))
if ($version -lt [version]'22.12.0') {
    Stop-Setup "Node.js が古いです（今は $version）。https://nodejs.org/ から新しい「LTS」を入れて、もう一度 setup.cmd を開いてください。"
}

New-Item -ItemType Directory -Force -Path $dir | Out-Null
$hasUrl = Test-Path $settings
Write-Host 'DiscordのウェブフックURLを貼り付けて Enter を押してください（右クリックで貼り付けられます）。'
if ($hasUrl) { Write-Host '前に登録したURLのままでよければ、何も入れずに Enter を押してください。' }
while ($true) {
    $url = (Read-Host 'URL').Trim()
    if (-not $url -and $hasUrl) { break }
    if ($url -match '^https://(ptb\.|canary\.)?discord(app)?\.com/api/webhooks/\d+/[\w-]+$') {
        Set-Content -Path $settings -Value "DISCORD_WEBHOOK_URL=$url" -Encoding Ascii
        break
    }
    Write-Host 'ウェブフックのURLではないようです。https://discord.com/api/webhooks/ で始まるものを貼ってください。' -ForegroundColor Yellow
}

Write-Host ''
Write-Host '必要な部品を入れています...'
Set-Location $root
& npm.cmd ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Stop-Setup '部品を入れられませんでした。上に出ている文字を送ってください。' }

Write-Host ''
Write-Host '一度動かしてみます...'
& $node $script
if ($LASTEXITCODE -ne 0) { Stop-Setup 'うまく動きませんでした。上の「失敗しました」の行を送ってください。まだ登録はしていません。' }

# conhost --headless を通すと、動くたびに黒い画面が出ない
$conhost = Join-Path $env:SystemRoot 'System32\conhost.exe'
$action = New-ScheduledTaskAction -Execute $conhost -Argument "--headless `"$node`" `"$script`"" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 30)
$options = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $options `
    -Description 'レスコン公式サイトのお知らせをDiscordに送る' -Force | Out-Null

Write-Host ''
Write-Host '登録できました。このPCがついていてサインインしている間、30分おきに確認します。' -ForegroundColor Green
Write-Host 'このフォルダを移動したり名前を変えたりしたら、もう一度 setup.cmd を開いてください。'
Write-Host "動いた記録: $(Join-Path $dir 'log.txt')"
