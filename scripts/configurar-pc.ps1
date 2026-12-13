# Prepara un PC con Windows para crear temas de la web y atender el bot de Discord.
# Uso (en PowerShell):  powershell -ExecutionPolicy Bypass -File configurar-pc.ps1
# No guarda ningún secreto en el repositorio: el token del bot se pide aquí y se guarda solo en este PC.

function Write-Paso($m){ Write-Host "`n== $m" -ForegroundColor Cyan }
function Update-RutaPath { $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') }

Write-Paso 'Instalando programas (Git, GitHub CLI, Poppler para leer PDFs, Bun para el bot)'
foreach ($id in 'Git.Git','GitHub.cli','oschwartz10612.Poppler','Oven-sh.Bun') {
  winget install --id $id -e --silent --accept-package-agreements --accept-source-agreements | Out-Null
  Write-Host "  $id listo"
}
Update-RutaPath
$git = 'C:\Program Files\Git\cmd\git.exe'
$gh  = 'C:\Program Files\GitHub CLI\gh.exe'

Write-Paso 'Sesión de GitHub'
& $gh auth status *> $null
if ($LASTEXITCODE) { & $gh auth login --hostname github.com --git-protocol https --web }
& $gh auth setup-git

Write-Paso 'Repositorio de la web'
$repo = Join-Path $HOME 'Documents\tests-estudio'
if (Test-Path (Join-Path $repo '.git')) { & $git -C $repo pull }
else { & $git clone https://github.com/angelmou42/tests-estudio.git $repo }
$login = (& $gh api user --jq .login).Trim()
$uid   = (& $gh api user --jq .id).Trim()
& $git -C $repo config user.name $login
& $git -C $repo config user.email "$uid+$login@users.noreply.github.com"

Write-Paso 'Bot de Discord'
$dir = Join-Path $HOME '.claude\channels\discord'
New-Item -ItemType Directory -Force $dir | Out-Null
$envFile = Join-Path $dir '.env'
if (Test-Path $envFile) { Write-Host '  El token ya estaba guardado en este PC.' }
else {
  $sec = Read-Host 'Pega el token del bot (Developer Portal > Bot > Reset Token)' -AsSecureString
  $tok = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)).Trim()
  if ($tok) { Set-Content -Encoding ascii -Path $envFile -Value "DISCORD_BOT_TOKEN=$tok"; icacls $envFile /inheritance:r /grant:r "$($env:USERNAME):F" | Out-Null; Write-Host '  Token guardado.' }
}
$accessFile = Join-Path $dir 'access.json'
if (Test-Path $accessFile) { Write-Host '  La lista de acceso ya existía.' }
else {
  $ids = Read-Host 'IDs de Discord que pueden usar el bot, separados por comas (están en access.json del otro PC)'
  $list = @($ids -split '[,; ]+' | Where-Object { $_ -match '^\d{15,22}$' })
  if ($list.Count) {
    [ordered]@{ dmPolicy='allowlist'; allowFrom=$list; groups=@{}; pending=@{} } | ConvertTo-Json | Set-Content -Encoding utf8 $accessFile
    Write-Host "  Acceso limitado a $($list.Count) persona(s)."
  } else { Write-Host '  Sin IDs: el bot pedirá código de emparejamiento (/discord:access pair).' -ForegroundColor Yellow }
}

Write-Paso 'Listo'
Write-Host "Abre Claude (pestaña Code), crea una sesión en la carpeta $repo y activa el plugin de Discord."
Write-Host 'Recuerda: usa el bot solo en el PC que esté encendido.'
