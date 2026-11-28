# docs/master/evidencias/scrum1861/simulacro-r28.ps1 — SCRUM-1861 · el simulacro de RUNBOOKS §R28, de punta a punta
#
# Uso (desde la raíz del repo, con un cluster Postgres DESECHABLE ya arrancado en loopback):
#   powershell -File docs/master/evidencias/scrum1861/simulacro-r28.ps1 -PgBin <carpeta bin> -Puerto <p> -Trabajo <carpeta fuera del repo> [-Parche]
#
# Lo que hace, en el orden de §R28: crea ORIGEN y DESTINO (`yaqu_r28_*_test`) con el esquema del repo
# (`migrate diff --from-empty`, nunca `db push`) → siembra el origen → censa el ANTES → §1 volcado REAL
# (`scripts/backup-dump.mjs`) y `--restore-test` → §3 restauración REAL (`scripts/backup-restore.mjs`)
# al destino vacío → censa el DESPUÉS → compara → §5.5 altas sin id → CONTROL: muta 1 céntimo y 1 byte y
# exige que el comparador lo vea.
#
# -Parche: restaura con una COPIA temporal de backup-restore.mjs con el arreglo de las secuencias (la
# consulta solo pregunta por `id` donde la columna existe). La copia vive en scripts/ mientras corre (por
# sus imports relativos) y se borra al final. El fichero del repo NO se toca.
#
# La clave de cifrado es DESECHABLE: 32 bytes aleatorios generados aquí, a un fichero de -Trabajo, y no
# se imprimen. No es ninguna clave del proyecto.
param(
  [Parameter(Mandatory)] [string] $PgBin,
  [Parameter(Mandatory)] [int] $Puerto,
  [Parameter(Mandatory)] [string] $Trabajo,
  [switch] $Parche
)
$ErrorActionPreference = 'Continue'
$u = "postgresql://postgres@127.0.0.1:$Puerto"
$guion = 'docs/master/evidencias/scrum1861/simulacro-r28.mjs'
New-Item -ItemType Directory -Force $Trabajo, "$Trabajo\out" | Out-Null
Get-ChildItem "$Trabajo\out" -Filter '*.enc' | Remove-Item
function Paso($t) { Write-Output ''; Write-Output "== $t" }

Paso 'esquema desde el repo (migrate diff --from-empty)'
node node_modules/prisma/build/index.js migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script --output "$Trabajo\esquema.sql" 2>$null
$n = (Select-String -Path "$Trabajo\esquema.sql" -Pattern '^CREATE TABLE').Count
Write-Output "CREATE TABLE en el DDL: $n (modelos en schema.prisma: $((Select-String -Path prisma/schema.prisma -Pattern '^model ').Count))"
if ($n -eq 0) { Write-Output 'CIEGO: DDL vacio'; exit 2 }
foreach ($db in 'yaqu_r28_origen_test', 'yaqu_r28_destino_test') {
  & "$PgBin\psql.exe" -q -c "DROP DATABASE IF EXISTS $db" -c "CREATE DATABASE $db" -d "$u/postgres"
  & "$PgBin\psql.exe" -q -v ON_ERROR_STOP=1 -f "$Trabajo\esquema.sql" -d "$u/$db"
  Write-Output "$db - esquema exit $LASTEXITCODE"
}

Paso 'sembrar el origen'
node $guion sembrar "$u/yaqu_r28_origen_test"
Paso 'censo ANTES (origen)'
node $guion censar "$u/yaqu_r28_origen_test" "$Trabajo\antes.json"

$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
$env:BACKUP_ENCRYPTION_KEY = [Convert]::ToBase64String($b)
$env:BACKUP_DIR = "$Trabajo\out"

Paso 'R28 1 volcado REAL (scripts/backup-dump.mjs) contra el origen'
$env:DATABASE_URL = "$u/yaqu_r28_origen_test"
$t0 = Get-Date; node scripts/backup-dump.mjs; $x = $LASTEXITCODE
Write-Output "backup-dump exit $x - $([int]((Get-Date) - $t0).TotalMilliseconds) ms"
$fichero = Get-ChildItem "$Trabajo\out" -Filter '*.logical.gz.enc' | Select-Object -First 1
Write-Output "fichero: $($fichero.Name) - $($fichero.Length) bytes"
node scripts/backup-dump.mjs --restore-test; Write-Output "restore-test exit $LASTEXITCODE"

Paso "R28 3 restauracion REAL al destino vacio ($(if ($Parche) { 'COPIA CON PARCHE' } else { 'scripts/backup-restore.mjs de la rama' }))"
$restaurador = 'scripts/backup-restore.mjs'
if ($Parche) {
  $restaurador = 'scripts/_r28-restore-con-parche.tmp.mjs'
  $viejo = "``SELECT pg_get_serial_sequence('`"`${t}`"', 'id') AS seq``,"
  $nuevo = "``SELECT pg_get_serial_sequence('`"`${t}`"', 'id') AS seq FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = '`${t}' AND column_name = 'id'``,"
  $src = [IO.File]::ReadAllText((Resolve-Path 'scripts/backup-restore.mjs'))
  if (-not $src.Contains($viejo)) { Write-Output 'CIEGO: la linea a parchear ya no esta'; exit 2 }
  [IO.File]::WriteAllText((Join-Path (Resolve-Path 'scripts') '_r28-restore-con-parche.tmp.mjs'), $src.Replace($viejo, $nuevo), (New-Object Text.UTF8Encoding $false))
}
$env:DATABASE_URL = "$u/yaqu_r28_destino_test"
$t0 = Get-Date; node $restaurador $fichero.FullName; $x = $LASTEXITCODE
Write-Output "restauracion exit $x - $([int]((Get-Date) - $t0).TotalMilliseconds) ms"
if ($Parche) { Remove-Item $restaurador }
Remove-Item Env:BACKUP_ENCRYPTION_KEY, Env:DATABASE_URL, Env:BACKUP_DIR

Paso 'censo DESPUES (destino)'
node $guion censar "$u/yaqu_r28_destino_test" "$Trabajo\despues.json"
Paso 'R28 5 comparar ANTES y DESPUES'
node $guion comparar "$Trabajo\antes.json" "$Trabajo\despues.json"; Write-Output "comparar exit $LASTEXITCODE"
Paso 'R28 5.5 altas sin id explicito en la base restaurada'
node $guion insertar "$u/yaqu_r28_destino_test" 2>$null; Write-Output "insertar exit $LASTEXITCODE"
Paso 'CONTROL: el comparador ve 1 centimo y 1 byte?'
node $guion censar "$u/yaqu_r28_destino_test" "$Trabajo\tras-altas.json"
node $guion mutar "$u/yaqu_r28_destino_test"
node $guion censar "$u/yaqu_r28_destino_test" "$Trabajo\mutado.json"
node $guion comparar "$Trabajo\tras-altas.json" "$Trabajo\mutado.json"; Write-Output "comparar(control) exit $LASTEXITCODE (esperado 1)"
