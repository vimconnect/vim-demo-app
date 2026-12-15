import { createHmac, timingSafeEqual } from 'crypto';

const LIFETIME_SECONDS = 60 * 60;

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

/** Lets the settings page save after its one-time id token has been used: `<accountId>.<exp>.<signature>`. */
export function issueSettingsSessionToken(accountId: string, secret: string, now = Math.floor(Date.now() / 1000)): string {
  const payload = `${Buffer.from(accountId).toString('base64url')}.${now + LIFETIME_SECONDS}`;
  return `${payload}.${sign(payload, secret)}`;
}

/** The account the token was issued for, or null when it is malformed, forged or expired. */
/** The account of the settings session named in `request`'s `Authorization: Bearer` header, or null. */
export function accountOfSettingsRequest(request: Request, secret: string): string | null {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  return accountOfSettingsSessionToken(token, secret);
}

export function accountOfSettingsSessionToken(token: string, secret: string, now = Math.floor(Date.now() / 1000)): string | null {
  const [account, exp, signature, ...rest] = token.split('.');
  if (!account || !exp || !signature || rest.length > 0) return null;
  const expected = Buffer.from(sign(`${account}.${exp}`, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (!(Number(exp) > now)) return null;
  return Buffer.from(account, 'base64url').toString('utf8');
}
