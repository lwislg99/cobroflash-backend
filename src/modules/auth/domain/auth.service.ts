import crypto from 'crypto';
import { prisma } from '../../../core/db/prisma';
import { enviarCorreo, type ResultadoCorreo } from '../../../integrations/enviarCorreo';
import { config } from '../../../core/config/env';
import { sendWelcomeEmail } from '../../messaging/domain/lifecycle.service';
// SCRUM-475 · un aviso que no sale deja constancia -- y sin poder tumbar el registro.
import { conConstancia, dejarConstancia } from '../../messaging/domain/avisoConstancia';
import { constanciaDeFallo } from '../../messaging/domain/constanciaCorreo';
// SCRUM-508: la clase de correo sale del vocabulario cerrado, no de un literal a mano.
import { CLASES_DE_CORREO, type ContextoDeEnvio } from '../../messaging/domain/registroDeEnvios';
import { renderEmailLayout, escEmail } from '../../messaging/domain/emailLayout';
import { generateUniqueReferralCode, resolveReferrer } from './referral.service';
import { zonaDeAlta } from './zonaDeLaProvincia';
import { territorioDeAlta, type DomicilioDeclarado } from './territorioDeAlta';
import { maskEmail } from '../../../core/utils/utils';
import { tokenNuevo, valorGuardado } from './tokenDeAcceso'; // SCRUM-2021b: se guarda la huella

const MAGIC_LINK_TTL_MS = 15 * 60 * 1000;
const SESSION_TTL_MS    = 30 * 24 * 60 * 60 * 1000; // 30 días

/**
 * SCRUM-475 · el POST propio se retira: emisor único (`integrations/enviarCorreo.ts`).
 *
 * 🔴 SIGUE LANZANDO, Y ES DELIBERADO. Sus DOS llamadores detectan el fallo por la EXCEPCIÓN, y uno
 * de ellos hace `return { sent: true }` en la línea siguiente al `await`. Devolver un resultado en
 * vez de lanzar habría hecho que ese `sent: true` se cumpliera **también cuando el correo no sale**
 * — la mentira exacta que este ticket viene a quitar, introducida al quitarla de otro sitio.
 *
 * Lo que sí cambia, y a mejor: sin `RESEND_API_KEY` y sin `SMTP_URL` esto ya **no dice que salió**.
 * Antes caía a `createMailer()` → `streamTransport`, que escribe en un buffer y resuelve bien, así
 * que se registraba «email enviado OK» sobre un correo que no existía. El enlace mágico se sigue
 * imprimiendo en ese caso (SCRUM-39), que es la salida real de dev.
 */
// SCRUM-508 · `registro` entra por parámetro para poder dejar fila. Son DOS clases distintas —el
// enlace de acceso y la invitación al equipo— y se distinguen porque son dos correos distintos: uno
// devuelve a su cuenta a quien ya la tiene, el otro mete a alguien nuevo en la de otro.
// **Sigue lanzando** cuando no sale: sus dos llamadores dependen de la excepción (fase 1 de 475).
async function sendEmail(params: {
  to: string; subject: string; html: string; registro: ContextoDeEnvio;
}) {
  // ⚠️ `registro` se pasa EXPLÍCITO y no por el `...params` que había, aunque el spread ya lo
  // llevaría: el censo de SCRUM-508 deriva por AST quién manda su contexto, y con un spread solo
  // puede decir «no lo sé». Un censo que tiene que adivinar no vale, y hacerlo visible cuesta una
  // línea. El tipo de arriba sigue siendo lo que lo hace OBLIGATORIO.
  const r = await enviarCorreo({
    to: params.to, subject: params.subject, html: params.html, registro: params.registro,
    origen: 'auth',
  });
  if (!r.enviado) throw new Error(`no se pudo enviar el email (${r.motivo || 'desconocido'})`);
  return r;
}

// ── SCRUM-1894 · EL CÓDIGO DEL CORREO (hotfix del piloto, SCRUM-1893) ───────────────────────────────
//
// El correo del enlace mágico lleva además un código de 6 cifras para entrar desde OTRO aparato (el
// correo en el móvil, la sesión en el ordenador). Diseño aprobado en SCRUM-1656 c.23139:
//
//  · El código SALE de lo guardado del token (SCRUM-2021b): no hay columna nueva ni fila nueva. La MISMA fila `magic_link`, los
//    MISMOS 15 minutos, el MISMO `usedAt`: usar el enlace o el código la gasta para los dos.
//  · Solo vale el código del ÚLTIMO correo de acceso de ese email. Pedir correos desde muchas IP no
//    multiplica los códigos válidos; con los intentos limitados en la ruta (5 por IP+correo y 5 por
//    correo, cada 15 min), la probabilidad de acertar a ciegas es ≤ 5 entre un millón.
//  · Las invitaciones al equipo (7 días, otra clase de correo, sin código) NO cuentan como «correo de
//    acceso»: se distinguen por su caducidad.

/** El código que acompaña a un enlace mágico: 6 cifras. Sale del valor GUARDADO en la fila (SCRUM-2021b),
 *  que es lo único que tiene el servidor al canjearlo. No se exporta: el test lo recalcula con SU propia copia de la receta (oráculo aparte). */
function codigoDelEnlace(guardado: string): string {
  const huella = crypto.createHash('sha256').update(`yaqu-codigo-de-acceso:${guardado}`).digest();
  return String(huella.readUInt32BE(0) % 1_000_000).padStart(6, '0');
}

/** Lo que se teclea, sin espacios ni guiones («123 456» → «123456»). `null` si no son 6 cifras.
 *  (Son cifras, no texto de persona: no hay tildes que normalizar.) */
export function normalizarCodigo(valor: unknown): string | null {
  if (typeof valor !== 'string' && typeof valor !== 'number') return null;
  const limpio = String(valor).replace(/[\s-]/g, '');
  return /^\d{6}$/.test(limpio) ? limpio : null;
}

/** «123456» → «123 456», como se pinta en el correo (se lee mejor y se teclea igual). */
function codigoParaLeer(codigo: string): string {
  return `${codigo.slice(0, 3)} ${codigo.slice(3)}`;
}

/**
 * A quién da acceso un email: la misma precedencia que `requestMagicLink` (el dueño gana; un operario
 * suspendido es como si no existiera). `null` si no hay cuenta.
 */
async function cuentaDelCorreo(email: string): Promise<{ merchantId: number; teamMemberId: number | null } | null> {
  const merchant = await prisma.merchant.findUnique({ where: { email }, select: { id: true } });
  if (merchant) return { merchantId: merchant.id, teamMemberId: null };
  const teamMember = await prisma.teamMember.findUnique({
    where: { email }, select: { id: true, merchantId: true, status: true },
  });
  if (!teamMember || teamMember.status === 'suspended') return null;
  return { merchantId: teamMember.merchantId, teamMemberId: teamMember.id };
}

/** Una fila `magic_link` es de un correo de ACCESO (15 min) y no de una invitación (7 días). */
function esCorreoDeAcceso(fila: { createdAt: Date; expiresAt: Date }): boolean {
  return fila.expiresAt.getTime() - fila.createdAt.getTime() <= MAGIC_LINK_TTL_MS + 60_000;
}

/**
 * SCRUM-1894 · canjea el código del correo. Devuelve el token de SESIÓN, o `null` si no vale — y
 * `null` es lo MISMO para «ese email no existe» que para «código equivocado», para no delatar cuentas.
 */
export async function canjearCodigoDeAcceso(email: string, codigo: string): Promise<string | null> {
  const cuenta = await cuentaDelCorreo(email);
  if (!cuenta) return null;

  const recientes = await prisma.authSession.findMany({
    where: { merchantId: cuenta.merchantId, teamMemberId: cuenta.teamMemberId, type: 'magic_link' },
    orderBy: { id: 'desc' },
    take: 10,
  });
  const ultimo = recientes.find(esCorreoDeAcceso);
  if (!ultimo) return null;

  const esperado = Buffer.from(codigoDelEnlace(ultimo.token));
  const recibido = Buffer.from(codigo);
  if (esperado.length !== recibido.length || !crypto.timingSafeEqual(esperado, recibido)) return null;

  // Se gasta con una escritura CONDICIONAL: si el enlace (o el mismo código desde otra pestaña) se
  // canjeó entre la lectura y aquí, no se abren dos sesiones con una sola credencial.
  const ahora = new Date();
  const gastado = await prisma.authSession.updateMany({
    where: { id: ultimo.id, usedAt: null, expiresAt: { gt: ahora } },
    data: { usedAt: ahora },
  });
  if (gastado.count !== 1) return null;

  return abrirSesionDesde({ merchantId: ultimo.merchantId, teamMemberId: ultimo.teamMemberId });
}

// SCRUM-39: los magic links (credenciales temporales: 15 min login / 7 días invitación)
// SOLO se loguean si el email está realmente deshabilitado (fallback dev/staging sin
// RESEND_API_KEY ni SMTP_URL — ahí el log es la única forma de entrar) o con
// LOG_MAGIC_LINKS=true explícito, env var que NO existe en producción. En prod
// (Resend configurado) el token jamás toca los logs de Railway.
function logMagicLink(tag: string, to: string, link: string) {
  const emailDisabled = !config.RESEND_API_KEY && !config.SMTP_URL;
  if (emailDisabled || process.env.LOG_MAGIC_LINKS === 'true') {
    console.log(`[${tag}] to=${to} link=${link}`);
  }
}

// SCRUM-92: emite el magic link de LOGIN (15 min) y lo envía por email. Compartido
// por la cuenta Merchant (owner, teamMemberId null) y por un TeamMember (operario,
// teamMemberId set) — mismo AuthSession { merchantId, teamMemberId, type:'magic_link' }
// que ya crea inviteTeamMember, así que verifyMagicLink/getSession/requireAuth (que
// derivan req.merchantId/req.userRole de esa fila) quedan INTACTOS: no hay lógica de
// rol/tenancy nueva que pueda equivocarse, solo un segundo punto de entrada que crea
// la fila con la forma ya probada.
/**
 * 🔴 SCRUM-475 · DEVUELVE LO QUE PASÓ CON EL CORREO, y sigue SIN LANZAR.
 *
 * Lo segundo es tan importante como lo primero: `POST /auth/login` está envuelto en un `try/catch`
 * que contesta `500 internal_error`. Si esto empezara a lanzar cuando el correo no sale, **cambiaría
 * la respuesta que ve un usuario sin sesión** — microcopy que aprueba el asesor (regla 30) — y
 * además le revelaría que su email existe. Así que el fallo se sigue capturando aquí; lo que cambia
 * es que ahora VIAJA como valor hacia quien pueda dejar constancia de él.
 */
async function issueLoginLink(params: {
  merchantId: number;
  teamMemberId: number | null;
  email: string;
  recipientName: string;
  businessName?: string | null;
}): Promise<ResultadoCorreo> {
  const { token, guardado } = tokenNuevo();
  const expiresAt = new Date(Date.now() + MAGIC_LINK_TTL_MS);

  await prisma.authSession.create({
    data: { merchantId: params.merchantId, teamMemberId: params.teamMemberId, token: guardado, type: 'magic_link', expiresAt },
  });

  const link = `${config.PUBLIC_BASE_URL}/auth/verify?token=${token}`;
  logMagicLink('magic-link', params.email, link); // SCRUM-39: gateado — en prod no se loguea

  const intro = params.businessName
    ? `Toca el botón y entras directo a tu cuenta de <strong>${escEmail(params.businessName)}</strong>. Sin contraseñas.`
    : 'Toca el botón y entras directo a tu cuenta. Sin contraseñas.';

  try {
    const r = await sendEmail({
      to: params.email,
      subject: 'Tu enlace de acceso a YaQu',
      // A6.4: layout de marca compartido (emailLayout.ts)
      html: renderEmailLayout({
        heading: 'Tu acceso a YaQu',
        bodyHtml: `<p style="margin:0 0 8px">Hola <strong>${escEmail(params.recipientName)}</strong>,</p>
<p style="margin:0">${intro}</p>`,
        ctaLabel: 'Entrar en YaQu',
        ctaUrl: link,
        // SCRUM-1894 · T1 y T2, firmados por delegación en SCRUM-1656 c.23139 (uso nº34). El código son
        // cifras calculadas aquí: no lleva nada del usuario y no hace falta escaparlo.
        bajoElBotonHtml: `¿Vas a entrar desde otro aparato? Escribe este código en la pantalla de acceso:<br/><strong>${codigoParaLeer(codigoDelEnlace(guardado))}</strong>`,
        footnote: 'El enlace y el código son de un solo uso y caducan en 15 minutos. Si no lo solicitaste, puedes ignorar este correo.',
      }),
      // SCRUM-508 · deja fila. Va al PROFESIONAL o a un operario suyo, nunca a un cliente:
      // `customerId` nulo. `merchantId` es la cuenta a la que da acceso, que es lo consultable.
      registro: { merchantId: params.merchantId, kind: CLASES_DE_CORREO.enlaceDeAcceso },
    });
    console.log(`[magic-link] email enviado OK a ${maskEmail(params.email)}`); // SCRUM-101
    return r;
  } catch (emailErr: any) {
    console.error(`[magic-link] ERROR enviando email a ${maskEmail(params.email)}:`, emailErr?.message || emailErr); // SCRUM-101
    return { enviado: false, motivo: 'fallo_envio', constancia: constanciaDeFallo(emailErr) };
  }
}

/**
 * SCRUM-475 · devuelve lo que pasó con el envío. `null` = NO SE INTENTÓ NINGUNO, y es el caso que
 * este ticket NO puede convertir en constancia de fallo: un email que no está registrado no genera
 * aviso, y decir lo contrario sería inventar un intento que no hubo. Ya deja su propia línea de log.
 */
export async function requestMagicLink(email: string): Promise<ResultadoCorreo | null> {
  const merchant = await prisma.merchant.findUnique({ where: { email } });
  if (merchant) {
    return issueLoginLink({ merchantId: merchant.id, teamMemberId: null, email, recipientName: merchant.name });
  }

  // SCRUM-92: si el email no es un Merchant, probar TeamMember (operario). Sin esto,
  // un operario que necesita VOLVER a entrar (cierra sesión, cambia de móvil, le
  // caduca la cookie) se queda fuera para siempre — el 1er acceso funciona por
  // inviteTeamMember, pero no había vía de vuelta. Precedencia: si el email coincide
  // con AMBAS tablas (raro: alguien es owner de un merchant Y operario de otro con el
  // mismo email — TeamMember.email es @unique global, así que nunca hay ambigüedad
  // DENTRO de TeamMember), gana el Merchant (ya resuelto arriba) — el operario sigue
  // pudiendo entrar a esa cuenta vía la invitación original o que se la reenvíen.
  const teamMember = await prisma.teamMember.findUnique({ where: { email } });
  if (!teamMember) {
    // Requisito del ticket: NUNCA revelar al usuario si el email existe (mismo 200
    // genérico de siempre) — pero SÍ dejar traza en servidor para poder depurarlo.
    // SCRUM-101: el email en SÍ es el dato que este log no debe guardar en claro — la
    // respuesta HTTP ya no lo revela al usuario; el log de Railway tampoco debe hacerlo.
    console.log(`[magic-link] intento de login con email no registrado: ${maskEmail(email)}`);
    return null;
  }
  if (teamMember.status === 'suspended') {
    // Mismo trato que "no existe": jamás confirmar el estado de una cuenta ajena.
    console.log(`[magic-link] intento de login de TeamMember SUSPENDIDO: ${maskEmail(email)} (id=${teamMember.id}, merchantId=${teamMember.merchantId})`); // SCRUM-101
    return null;
  }
  // status 'invited' se deja pasar a propósito: verifyMagicLink ya activa cualquier
  // AuthSession con teamMemberId al canjearla (mismo camino que aceptar la invitación
  // original), y getSession solo bloquea 'suspended' — no hace falta lógica nueva.

  const merchantOfMember = await prisma.merchant.findUnique({
    where: { id: teamMember.merchantId },
    select: { name: true },
  });
  return issueLoginLink({
    merchantId: teamMember.merchantId,
    teamMemberId: teamMember.id,
    email,
    recipientName: teamMember.name,
    businessName: merchantOfMember?.name,
  });
}

// Invita a un miembro del equipo: crea AuthSession magic_link vinculada al teamMemberId
/**
 * Crea la invitación (authSession de 7 días) e intenta entregarla por email.
 *
 * SCRUM-131: devuelve **si el email SALIÓ**. Antes era `Promise<void>` y el `catch` del envío
 * se tragaba el error, así que `resendInvite` y la ruta respondían `{ok:true}` pase lo que
 * pase: un admin veía "invitación reenviada" con Resend caído. Misma familia que el cluster
 * 114-129 (marcar enviado sin confirmar el envío).
 *
 * NO lanza si el email falla, y es deliberado: la invitación **existe y es válida** (la
 * authSession está creada y el enlace vive 7 días) — lo único que no ocurrió es la entrega.
 * Lanzar obligaría a revertir algo que sí es correcto; lo honesto es informar con `sent`.
 */
export async function inviteTeamMember(params: {
  merchantId: number;
  teamMemberId: number;
  memberName: string;
  memberEmail: string;
  merchantName: string;
}): Promise<{ sent: boolean; reason?: 'not_configured' | 'email_send_failed' }> {
  const { token, guardado } = tokenNuevo();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 días para aceptar invitación

  await prisma.authSession.create({
    data: {
      merchantId: params.merchantId,
      teamMemberId: params.teamMemberId,
      token: guardado,
      type: 'magic_link',
      expiresAt,
    },
  });

  const link = `${config.PUBLIC_BASE_URL}/auth/verify?token=${token}`;
  logMagicLink('invite', params.memberEmail, link); // SCRUM-39 (a): mismo gate — link válido 7 días

  // SCRUM-131: sin Resend NI SMTP, `createMailer()` cae a `streamTransport` — `sendMail`
  // NO lanza y el correo no va a ninguna parte. Reportar `sent:true` ahí sería la MISMA
  // mentira que este ticket cierra, un nivel más abajo. Se distingue como `not_configured`
  // (motivo que ya existe en sendOutcome.ts). No se toca `sendEmail` ni el magic link de
  // login: en dev/staging el log del enlace es la vía de entrada prevista (SCRUM-39).
  if (!config.RESEND_API_KEY && !config.SMTP_URL) {
    console.warn(`[invite] email NO configurado (sin Resend ni SMTP): la invitación existe pero no se entrega`);
    return { sent: false, reason: 'not_configured' };
  }

  try {
    await sendEmail({
      to: params.memberEmail,
      subject: `Te han invitado a YaQu — ${params.merchantName}`,
      // A6.4: layout de marca compartido (emailLayout.ts)
      html: renderEmailLayout({
        heading: `${escEmail(params.merchantName)} te invita a su equipo`,
        bodyHtml: `<p style="margin:0 0 8px">Hola <strong>${escEmail(params.memberName)}</strong>,</p>
<p style="margin:0"><strong>${escEmail(params.merchantName)}</strong> te ha invitado a colaborar en su cuenta de YaQu.</p>`,
        ctaLabel: 'Aceptar invitación',
        ctaUrl: link,
        footnote: 'Este enlace caduca en 7 días. Si no esperabas esta invitación, puedes ignorar este correo.',
      }),
      // SCRUM-508 · deja fila, con SU clase: la invitación no es el enlace de acceso. Va a alguien
      // del equipo, no a un cliente, así que `customerId` es nulo.
      registro: { merchantId: params.merchantId, kind: CLASES_DE_CORREO.invitacion },
    });
    console.log(`[invite] email enviado OK a ${maskEmail(params.memberEmail)}`); // SCRUM-101
    return { sent: true };
  } catch (emailErr: any) {
    console.error(`[invite] ERROR enviando email a ${maskEmail(params.memberEmail)}:`, emailErr?.message || emailErr); // SCRUM-101
    return { sent: false, reason: 'email_send_failed' }; // SCRUM-131: el fallo VIAJA
  }
}

export async function verifyMagicLink(token: string): Promise<string | null> {
  const guardado = valorGuardado(token);
  if (!guardado) return null;
  const session = await prisma.authSession.findUnique({ where: { token: guardado } });

  if (!session) return null;
  if (session.type !== 'magic_link') return null;
  if (session.usedAt) return null;
  const ahora = new Date();
  if (session.expiresAt < ahora) return null;

  // SCRUM-1963 · Se gasta con una escritura CONDICIONAL, como el código (`canjearCodigoDeAcceso`): si el
  // código de este correo, u otra pestaña con este enlace, la gastó entre la lectura y aquí, no se abre
  // una segunda sesión con una sola credencial.
  const gastada = await prisma.authSession.updateMany({
    where: { id: session.id, usedAt: null, expiresAt: { gt: ahora } },
    data: { usedAt: ahora },
  });
  if (gastada.count !== 1) return null;

  // La sesión nueva es del MISMO comercio y miembro que la fila gastada (regla 2): se pasan los dos
  // campos y nada más.
  return abrirSesionDesde({ merchantId: session.merchantId, teamMemberId: session.teamMemberId });
}

/**
 * Lo que pasa DESPUÉS de gastar un enlace (o su código, SCRUM-1894): activar al operario invitado y
 * crear la sesión de 30 días. Una sola copia para los dos caminos de entrada.
 *
 * SCRUM-2042 · `null` si el operario está SUSPENDIDO: no abre sesión ni deja de estarlo (decisión por
 * delegación, SCRUM-1656 c.21978). La condición va en la escritura, y la escritura y la sesión en la
 * misma transacción: `suspendTeamMember` escribe la MISMA fila antes de borrar las sesiones, así que
 * una suspensión simultánea o llega antes (aquí no se admite) o llega después (y borra esta sesión).
 */
async function abrirSesionDesde(session: { merchantId: number; teamMemberId: number | null }): Promise<string | null> {
  const { teamMemberId } = session;
  const { token: sessionToken, guardado } = tokenNuevo();
  const data = {
    merchantId: session.merchantId,
    teamMemberId: teamMemberId ?? null,
    token: guardado,
    type: 'session',
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  };

  if (!teamMemberId) {
    await prisma.authSession.create({ data });
    return sessionToken;
  }

  return prisma.$transaction(async (tx) => {
    // El invitado pasa a activo; para el que ya lo está, la escritura solo toma su fila.
    const admitido = await tx.teamMember.updateMany({
      where: { id: teamMemberId, merchantId: session.merchantId, status: { in: ['invited', 'active'] } },
      data: { status: 'active' },
    });
    if (admitido.count !== 1) return null;
    await tx.authSession.create({ data });
    return sessionToken;
  });
}

export async function getSession(token: string) {
  const guardado = valorGuardado(token);
  if (!guardado) return null;
  const session = await prisma.authSession.findUnique({
    where: { token: guardado },
    include: {
      merchant: {
        // SCRUM-102: isPlatformOwner viaja con la sesión para isVerifiedPlatformOwner()
        select: { id: true, name: true, email: true, plan: true, planExpiresAt: true, onboardingCompleted: true, isPlatformOwner: true },
      },
      teamMember: {
        select: { id: true, name: true, role: true, status: true },
      },
    },
  });
  if (!session) return null;
  if (session.type !== 'session') return null;
  if (session.expiresAt < new Date()) return null;
  // Suspendidos no pueden entrar
  if (session.teamMember && session.teamMember.status === 'suspended') return null;
  return session;
}

export async function revokeSession(token: string): Promise<void> {
  const guardado = valorGuardado(token);
  if (!guardado) return;
  await prisma.authSession.deleteMany({ where: { token: guardado } });
}

export async function registerMerchant(params: {
  name: string;
  email: string;
  country?: string;
  ref?: string;
  // V0-3: atribución de adquisición ("utm_source/medium/campaign" o "ref:CODIGO")
  source?: string;
  // SCRUM-1522e: de ella sale la zona con la que nace el comercio (zonaDeLaProvincia.ts)
  provincia?: string;
  // SCRUM-1536d: las dos respuestas del domicilio fiscal (territorioDeAlta.ts); obligatorias con ES
  domicilio?: DomicilioDeclarado;
}): Promise<void> {
  const existing = await prisma.merchant.findUnique({ where: { email: params.email } });
  if (existing) {
    // SCRUM-475 · se MIRA lo que devolvió. Quien se registra con un email que ya existe recibe un
    // enlace de acceso en vez de una cuenta nueva; si ese correo no sale, se queda mirando un
    // «Revisa tu email» que no va a llegar nunca. Antes de esto no quedaba ni una línea de ello.
    dejarConstancia('enlace_de_acceso', params.email, await requestMagicLink(params.email));
    return;
  }

  // SCRUM-94: si el email pertenece a un OPERARIO (TeamMember no suspendido) y NO es un Merchant,
  // NO crear una cuenta nueva: le robaría el acceso como operario — el magic link daría precedencia
  // al Merchant recién creado (ver requestMagicLink) y perdería la vía de vuelta a su equipo, sin que
  // el admin pueda arreglarlo. Se rechaza con un error TIPADO que la ruta traduce a un mensaje claro
  // pero GENÉRICO (sin revelar la empresa). 'suspended' NO se rechaza: ya no puede entrar (no se le
  // quita nada) y registrar su propio negocio es legítimo. TeamMember.email es @unique global.
  const teamMember = await prisma.teamMember.findUnique({ where: { email: params.email } });
  if (teamMember && teamMember.status !== 'suspended') {
    const err = new Error('email_belongs_to_team') as Error & { code?: string };
    err.code = 'email_belongs_to_team';
    throw err;
  }

  // SCRUM-1522e · la zona se resuelve ANTES de crear nada, y si no sale, no se crea: un comercio de
  // España sin provincia LANZA aquí (`provincia_required` / `provincia_desconocida`). Hasta hoy este
  // `create` no escribía `timezone` y todo comercio nacía a NULL, o sea con el día contado en UTC.
  const country = params.country ?? 'ES';
  const timezone = zonaDeAlta(country, params.provincia);
  // SCRUM-1536d · forales y Canarias no entran por ahora (Jira c.20218 y c.20225). Mismo punto y
  // misma propiedad que la zona: lanza `territorio_excluido` antes de crear nada.
  const domicilioFiscalForal = territorioDeAlta(country, timezone, params.domicilio);

  // Atribución de referido (si llega un código válido y no es autorreferencia)
  const referredBy = params.ref ? await resolveReferrer(params.ref) : null;
  const referralCode = await generateUniqueReferralCode(params.name);

  const created = await prisma.merchant.create({
    data: {
      name: params.name,
      email: params.email,
      country,
      timezone,
      // SCRUM-1536d: en España, la respuesta «no» del alta en la columna que ya existía (sin ALTER).
      ...(domicilioFiscalForal === false ? { domicilioFiscalForal } : {}),
      status: 'active',
      plan: 'trial',
      planExpiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      referralCode,
      referredBy: referredBy ?? null,
      acquisitionSource: params.source ?? (params.ref ? `ref:${params.ref}` : null), // V0-3
    },
  });

  // Email de bienvenida (no bloquea el registro si falla)
  //
  // SCRUM-475 · ⚠️ SIGUE SIN `await`: la cuenta ya está creada y un aviso que no sale NO puede
  // tumbar el registro. Lo que cambia es que el `.catch()` que solo escribía el mensaje del error
  // —sin decir a QUIÉN no se le dio la bienvenida, y que no se disparaba cuando el fallo venía
  // DEVUELTO en vez de lanzado— pasa a ser constancia de los dos canales.
  conConstancia('bienvenida', params.email, sendWelcomeEmail(created.id));

  // SCRUM-475 · el enlace con el que el recién registrado entra por primera vez. Si no sale, tiene
  // una cuenta y ninguna forma de acceder a ella, y hasta hoy eso no dejaba rastro.
  dejarConstancia('enlace_de_acceso', params.email, await requestMagicLink(params.email));
}
