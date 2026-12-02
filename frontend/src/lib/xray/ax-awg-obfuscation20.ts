import { generateSignaturePackets, type AwgObfuscation } from '@/lib/xray/amneziawg-obfuscation';
import { PLAIN_WIREGUARD_OBFUSCATION } from '@/lib/xray/ax-awg-plain';

const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

const H_MAX = 2147483647;
const H_MIN_WIDTH = 1000;

// One range per quarter of 5..2^31-1, so they never overlap; the cap is what the
// amneziawg-windows-client editor accepts. Mirrors 3AX-UI 1.8's generateHRanges.
function generateHRanges(): [string, string, string, string] {
  const lo = 5;
  const bandSize = Math.floor((H_MAX - lo + 1) / 4);
  return Array.from({ length: 4 }, (_, i) => {
    const bandLo = lo + i * bandSize;
    const bandHi = bandLo + bandSize - 1;
    const start = randInt(bandLo, bandHi - H_MIN_WIDTH - 1);
    return `${start}-${randInt(start + H_MIN_WIDTH, bandHi - 1)}`;
  }) as [string, string, string, string];
}

// An AmneziaWG 2.0 set for clients without 3.x (#3): every 3.x knob stays off, so
// no config line a 2.0 client refuses is written. Ranges follow 3AX-UI 1.8.
export function generateAwgObfuscation20(): AwgObfuscation {
  const jmin = randInt(40, 89);
  const s1 = randInt(15, 150);
  let s2 = randInt(15, 150);
  while (s1 + 56 === s2) s2 = randInt(15, 150);
  const [h1, h2, h3, h4] = generateHRanges();
  return {
    ...PLAIN_WIREGUARD_OBFUSCATION,
    jc: randInt(3, 6),
    jmin,
    jmax: jmin + randInt(50, 250),
    s1,
    s2,
    s3: randInt(8, 55),
    s4: randInt(4, 27),
    h1,
    h2,
    h3,
    h4,
    i1: `<r ${randInt(32, 256)}>`,
    ...generateSignaturePackets(),
  };
}
