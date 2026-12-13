import { describe, expect, it } from 'vitest';

import { genAmneziaWGConfig } from '@/lib/xray/inbound-link';
import { buildAmneziaWGClientConfig } from '@/pages/clients/amneziawgConfig';
import type { AmneziawgInboundSettings } from '@/schemas/protocols/inbound/amneziawg';
import type { ClientRecord, InboundOption } from '@/hooks/useClients';

// Phones, routers and AmneziaWG apps keep one Address line, so a dual-stack client needs the
// comma list to get IPv6 (#3); AmneziaVPN's Linux/macOS daemon needs separate lines, IPv4 last.
const ONE_LINE = ['Address = 10.66.66.2/32, 2001:db8::2/128'];
const SEPARATE = ['Address = 2001:db8::2/128', 'Address = 10.66.66.2/32'];

function addressLines(conf: string): string[] {
  return conf.split('\n').filter((line) => line.startsWith('Address'));
}

const server = {
  publicKey: 'serverPubKey==',
  primaryDns: '',
  secondaryDns: '',
  mtu: 1420,
  jc: 4,
  jmin: 40,
  jmax: 100,
  s1: 30,
  s2: 90,
  s3: 0,
  s4: 0,
  h1: '',
  h2: '',
  h3: '',
  h4: '',
};

describe.each([
  ['one comma list by default', false, ONE_LINE],
  ['separate lines with IPv4 last when the inbound asks', true, SEPARATE],
])(
  'AmneziaWG .conf writes a dual-stack client address as %s',
  (_mode, separateAddressLines, want) => {
    it.each([
      ['IPv4 stored first', ['10.66.66.2/32', '2001:db8::2/128']],
      ['IPv6 stored first', ['2001:db8::2/128', '10.66.66.2/32']],
    ])('share-link emitter, %s', (_name, allowedIPs) => {
      const settings = {
        server: { ...server, separateAddressLines },
        clients: [{ email: 'peer-1', privateKey: 'clientPrivKey==', allowedIPs }],
      } as unknown as AmneziawgInboundSettings;
      const conf = genAmneziaWGConfig({
        settings,
        address: 'awg.example.test',
        port: 51820,
        remark: 'awg-peer-1',
        peerIndex: 0,
      });
      expect(addressLines(conf)).toEqual(want);
    });

    it('clients-page emitter, from the stored comma list', () => {
      const client = {
        email: 'peer-1',
        privateKey: 'clientPrivKey==',
        allowedIPs: '10.66.66.2/32,2001:db8::2/128',
      } as unknown as ClientRecord;
      const inbound = {
        id: 1,
        tag: 'awg-1',
        remark: 'awg',
        port: 51820,
        protocol: 'amneziawg',
        awgServer: { ...server, separateAddressLines },
      } as unknown as InboundOption;
      const conf = buildAmneziaWGClientConfig(client, inbound, 'awg.example.test');
      expect(addressLines(conf)).toEqual(want);
    });
  },
);
