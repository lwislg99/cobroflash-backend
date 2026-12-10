# SCRUM-2003 · mutaciones UNA VEZ sobre dist/ (no src/): base sin mutar primero, cada mutante restaurado byte a byte.
# Uso: npm run build; luego powershell -File docs/master/evidencias/SCRUM-2003/mutar.ps1 (TAP a $env:TEMP, fuera del árbol).
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '../../../..'))
Remove-Item Env:FORCE_COLOR -ErrorAction SilentlyContinue
$rutas = 'dist/modules/consultoria/app/routes/consultoriaPublic.routes.js'
$entrega = 'dist/modules/consultoria/domain/entrega.js'
$test = 'tests/scrum2003-formulario-consultoria.test.mjs'
$muts = @(
  @{ n='M1 sin trampa';      f=$rutas;   de='if ((0, solicitud_1.caeEnLaTrampa)(req.body))'; a='if (false)' },
  @{ n='M2 sin tope global'; f=$rutas;   de='if ((0, rateLimit_1.hitRateLimit)(`${ambito}:global`, maxGlobal, UNA_HORA))'; a='if (false)' },
  @{ n='M3 sin tabla dice si'; f=$entrega; de="entregada: false, motivo: 'tabla_no_disponible'"; a='entregada: true' },
  @{ n='M5 fallo de base dice si'; f=$entrega; de="entregada: false, motivo: 'error_al_guardar'"; a='entregada: true' },
  @{ n='M4 fuga al log';     f=$rutas;   de='const v = (0, solicitud_1.validarSolicitud)(req.body);'; a='console.log(JSON.stringify(req.body)); const v = (0, solicitud_1.validarSolicitud)(req.body);' }
)
# BASE sin mutar
node --test --test-force-exit --test-reporter=tap $test *> "$env:TEMP\mut-base.tap"
"BASE exit=$LASTEXITCODE " + ((Select-String -Path "$env:TEMP\mut-base.tap" -Pattern '^# (pass|fail)') -join ' ')
foreach ($m in $muts) {
  $orig = [IO.File]::ReadAllText((Resolve-Path $m.f))
  if (-not $orig.Contains($m.de)) { "$($m.n): CIEGO (no encuentro el punto a mutar)"; continue }
  [IO.File]::WriteAllText((Resolve-Path $m.f), $orig.Replace($m.de, $m.a))
  try {
    node --test --test-force-exit --test-reporter=tap $test *> "$env:TEMP\mut.tap"
    $code = $LASTEXITCODE
    $caidos = (Select-String -Path "$env:TEMP\mut.tap" -Pattern '^not ok' | ForEach-Object { $_.Line }) -join ' | '
    "$($m.n): exit=$code caen: $caidos"
  } finally { [IO.File]::WriteAllText((Resolve-Path $m.f), $orig) }
}
