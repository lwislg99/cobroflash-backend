// tests/_certificado-de-mentira.mjs — SCRUM-2192 · un certificado autofirmado, generado al vuelo.
//
// Se genera en cada pasada con `openssl` y vive en un directorio temporal que se borra: en el repo
// no entra ningún certificado ni ninguna clave, ni de ejemplo. Sin `openssl` LANZA: un test que no
// ha podido generar su certificado no ha mirado nada, y no puede salir en verde.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Una CA, un servidor de loopback y un `.p12` de cliente firmados por ella. */
export function certificadoDeMentira() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-cert-'));
  const contrasena = `clave-${randomBytes(12).toString('hex')}`;
  const ssl = (...args) => execFileSync('openssl', args, {
    cwd: dir,
    stdio: ['ignore', 'pipe', 'pipe'],
    // MSYS convierte `/CN=…` en una ruta de Windows.
    env: { ...process.env, MSYS_NO_PATHCONV: '1', MSYS2_ARG_CONV_EXCL: '*', CLAVE_P12: contrasena },
  });
  try {
    fs.writeFileSync(path.join(dir, 'min.cnf'),
      '[req]\ndistinguished_name=dn\n[dn]\n[ca]\nbasicConstraints=critical,CA:TRUE\n[srv]\nsubjectAltName=IP:127.0.0.1\n');
    const cfg = ['-config', 'min.cnf'];
    ssl('req', '-x509', ...cfg, '-extensions', 'ca', '-newkey', 'rsa:2048', '-nodes', '-days', '2',
      '-subj', '/CN=ca-de-mentira', '-keyout', 'ca.key', '-out', 'ca.pem');
    for (const [quien, ext] of [['srv', ['-extfile', 'min.cnf', '-extensions', 'srv']], ['cli', []]]) {
      ssl('req', ...cfg, '-newkey', 'rsa:2048', '-nodes', '-subj', `/CN=${quien}-de-mentira`,
        '-keyout', `${quien}.key`, '-out', `${quien}.csr`);
      ssl('x509', '-req', '-in', `${quien}.csr`, '-CA', 'ca.pem', '-CAkey', 'ca.key', '-CAcreateserial',
        '-days', '2', ...ext, '-out', `${quien}.pem`);
    }
    // La CA va dentro del `.p12`, como en uno de verdad: así el cliente confía en el servidor falso.
    ssl('pkcs12', '-export', '-in', 'cli.pem', '-inkey', 'cli.key', '-certfile', 'ca.pem',
      '-passout', 'env:CLAVE_P12', '-out', 'cli.p12');
    const leer = (f) => fs.readFileSync(path.join(dir, f));
    return {
      p12Base64: leer('cli.p12').toString('base64'),
      contrasena,
      clavePem: leer('cli.key').toString('utf8'),
      servidor: { key: leer('srv.key'), cert: leer('srv.pem'), ca: leer('ca.pem') },
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
