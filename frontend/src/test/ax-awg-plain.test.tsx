import { Form } from 'antd';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { createDefaultAmneziawgInboundSettings } from '@/lib/xray/inbound-defaults';
import { genAmneziaWGConfig } from '@/lib/xray/inbound-link';
import { buildAmneziaWGClientConfig } from '@/pages/clients/amneziawgConfig';
import AmneziawgFields from '@/pages/inbounds/form/protocols/amneziawg';
import type { AmneziawgInboundSettings } from '@/schemas/protocols/inbound/amneziawg';
import type { ClientRecord, InboundOption } from '@/hooks/useClients';
import { HttpUtil, Msg } from '@/utils';
import { makeTestQueryClient, renderWithProviders } from './test-utils';

type Server = AmneziawgInboundSettings['server'];

const PLAIN = {
  publicKey: 'serverPub',
  primaryDns: '8.8.8.8',
  secondaryDns: '',
  jc: 0,
  jmin: 40,
  jmax: 70,
  s1: 0,
  s2: 0,
  s3: 0,
  s4: 0,
  h1: '1',
  h2: ' 2 ',
  h3: '3-3',
  h4: '',
} as unknown as Server;

function configs(server: Server): string[] {
  const addresses = ['10.66.66.2/32', '2001:db8::2/128'];
  const base = { email: 'peer', privateKey: 'clientPriv', keepAlive: '15-25' };
  return [
    genAmneziaWGConfig({
      settings: {
        server,
        clients: [{ ...base, allowedIPs: addresses }],
      } as unknown as AmneziawgInboundSettings,
      address: 'awg.example.test',
      port: 51820,
      remark: 'peer',
      peerIndex: 0,
    }),
    buildAmneziaWGClientConfig(
      { ...base, allowedIPs: addresses.join(',') } as unknown as ClientRecord,
      { id: 1, port: 51820, protocol: 'amneziawg', awgServer: server } as unknown as InboundOption,
      'awg.example.test',
    ),
  ];
}

const EXPECTED = [
  '[Interface]',
  'PrivateKey = clientPriv',
  'Address = 2001:db8::2/128',
  'Address = 10.66.66.2/32',
  'DNS = 8.8.8.8',
  'MTU = 1420',
  '[Peer]',
  'PublicKey = serverPub',
  'AllowedIPs = 0.0.0.0/0, ::/0',
  'Endpoint = awg.example.test:51820',
  'PersistentKeepalive = 15',
];

function significantLines(conf: string): string[] {
  return conf.split('\n').filter((l) => l !== '' && !l.startsWith('#'));
}

// Official WireGuard apps refuse a config with any key they do not know.
describe('AmneziaWG config without obfuscation is plain WireGuard', () => {
  it('both emitters drop every AmneziaWG key', () => {
    for (const conf of configs(PLAIN)) expect(significantLines(conf)).toEqual(EXPECTED);
  });

  it.each<[string, Partial<Server>]>([
    ['Jc = 3', { jc: 3 }],
    ['S1 = 1', { s1: 1 }],
    ['S2 = 1', { s2: 1 }],
    ['S3 = 1', { s3: 1 }],
    ['S4 = 1', { s4: 1 }],
    ['H1 = 5', { h1: '5' }],
    ['H2 = 2-9', { h2: '2-9' }],
    ['H3 = 5', { h3: '5' }],
    ['H4 = 5', { h4: '5' }],
    ['I1 = <r 9>', { i1: '<r 9>' }],
    ['I5 = <r 9>', { i5: '<r 9>' }],
    ['HeaderProtectionKey = k', { headerProtectionKey: 'k' }],
    ['ContentPaddingAddition = 8', { contentPaddingAddition: '8' }],
    ['RekeyAfterTime = 100', { rekeyAfterTime: '100' }],
    ['RekeyTimeout = 4', { rekeyTimeout: '4' }],
    ['RejectAfterTime = 190', { rejectAfterTime: '190' }],
    ['KeepaliveTimeout = 9', { keepaliveTimeout: '9' }],
    ['MaxHandshakeAttempts = 15', { maxHandshakeAttempts: '15' }],
    ['RandomTrailers = on', { randomTrailers: true }],
    ['DisableCookies = on', { disableCookies: true }],
  ])('one set knob keeps the whole block: %s', (line, knob) => {
    for (const conf of configs({ ...PLAIN, ...knob })) {
      expect(conf.split('\n')).toEqual(expect.arrayContaining([line, 'Jmin = 40']));
    }
  });
});

function ServerValues() {
  const server = useWatch({ name: 'settings.server' });
  return <output data-testid="server">{JSON.stringify(server)}</output>;
}

describe('plain WireGuard button in the AmneziaWG inbound form', () => {
  it('turns a generated set into one both emitters write as plain WireGuard', async () => {
    vi.spyOn(HttpUtil, 'get').mockResolvedValue(new Msg(true, '', { ready: true, blockers: [] }));
    const server: Server = {
      ...createDefaultAmneziawgInboundSettings().server,
      publicKey: 'serverPub',
      secondaryDns: '',
    };
    function Harness() {
      const form = useForm({ defaultValues: { nodeId: null, settings: { server } } });
      return (
        <FormProvider {...form}>
          <Form>
            <AmneziawgFields
              awgPubKey="pub"
              regenInboundAwg={() => {}}
              regenInboundAwgObfuscation={() => {}}
            />
            <ServerValues />
          </Form>
        </FormProvider>
      );
    }
    renderWithProviders(<Harness />, { queryClient: makeTestQueryClient() });
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off (plain WireGuard)' }));
    await waitFor(() => {
      const current = JSON.parse(screen.getByTestId('server').textContent ?? '') as Server;
      for (const conf of configs(current)) expect(significantLines(conf)).toEqual(EXPECTED);
    });
  });
});
