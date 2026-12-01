import type { AwgObfuscation } from '@/lib/xray/amneziawg-obfuscation';

export const PLAIN_WIREGUARD_OBFUSCATION: AwgObfuscation = {
  jc: 0,
  jmin: 0,
  jmax: 0,
  s1: 0,
  s2: 0,
  s3: 0,
  s4: 0,
  h1: '',
  h2: '',
  h3: '',
  h4: '',
  i1: '',
  i2: '',
  i3: '',
  i4: '',
  i5: '',
  headerProtectionKey: '',
  contentPaddingAddition: '',
  rekeyAfterTime: '',
  rekeyTimeout: '',
  rejectAfterTime: '',
  keepaliveTimeout: '',
  maxHandshakeAttempts: '',
  randomTrailers: false,
  disableCookies: false,
};

const TEXT_FIELDS = [
  'i1',
  'i2',
  'i3',
  'i4',
  'i5',
  'headerProtectionKey',
  'contentPaddingAddition',
  'rekeyAfterTime',
  'rekeyTimeout',
  'rejectAfterTime',
  'keepaliveTimeout',
  'maxHandshakeAttempts',
] as const;

function isOwnMessageType(header: string | undefined, messageType: number): boolean {
  const h = (header ?? '').trim();
  return h === '' || h.split('-').every((bound) => Number(bound) === messageType);
}

// Mirrors Go's Obfuscation31.IsPlainWireGuard: such a server speaks plain WireGuard, so a
// client config must carry no key official WireGuard apps refuse.
export function isPlainWireguard(server: Partial<AwgObfuscation> | null | undefined): boolean {
  if (!server || server.jc !== 0 || server.s1 !== 0 || server.s2 !== 0) return false;
  if (server.s3 || server.s4 || server.randomTrailers || server.disableCookies) return false;
  const headers = [server.h1, server.h2, server.h3, server.h4];
  if (!headers.every((h, i) => isOwnMessageType(h, i + 1))) return false;
  return TEXT_FIELDS.every((field) => (server[field] ?? '').trim() === '');
}

// The lower bound of an AmneziaWG-only keepalive range, which plain WireGuard cannot parse.
export function keepAliveRangeMinimum(range: string): string {
  return range.split('-')[0];
}
