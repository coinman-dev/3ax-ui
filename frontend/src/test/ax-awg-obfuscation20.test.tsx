import { Form } from 'antd';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { generateAwgObfuscation20 } from '@/lib/xray/ax-awg-obfuscation20';
import { createDefaultAmneziawgInboundSettings } from '@/lib/xray/inbound-defaults';
import { genAmneziaWGConfig } from '@/lib/xray/inbound-link';
import AmneziawgFields from '@/pages/inbounds/form/protocols/amneziawg';
import {
  AmneziawgServerSchema,
  type AmneziawgInboundSettings,
} from '@/schemas/protocols/inbound/amneziawg';
import { HttpUtil, Msg } from '@/utils';
import { makeTestQueryClient, renderWithProviders } from './test-utils';

type Server = AmneziawgInboundSettings['server'];

// AmneziaWG 3.x keys: a 2.0 client (GL.iNet Mudi 7, #3) refuses a config that carries any.
const AWG3_KEYS = [
  'HeaderProtectionKey',
  'ContentPaddingAddition',
  'RekeyAfterTime',
  'RekeyTimeout',
  'RejectAfterTime',
  'KeepaliveTimeout',
  'MaxHandshakeAttempts',
  'RandomTrailers',
  'DisableCookies',
];

function confKeys(server: Server): string[] {
  const conf = genAmneziaWGConfig({
    settings: {
      server,
      clients: [{ email: 'peer', privateKey: 'clientPriv', allowedIPs: ['10.8.1.2/32'] }],
    } as unknown as AmneziawgInboundSettings,
    address: 'awg.example.test',
    port: 51820,
    peerIndex: 0,
  });
  return conf.split('\n').map((l) => l.split(' = ')[0]);
}

describe('generateAwgObfuscation20', () => {
  it('produces a 2.0 set: every 2.0 knob randomized, nothing from 3.x', () => {
    for (let i = 0; i < 200; i++) {
      const o = generateAwgObfuscation20();
      expect(o.jc).toBeGreaterThanOrEqual(3);
      expect(o.jc).toBeLessThanOrEqual(6);
      expect(o.jmin).toBeGreaterThanOrEqual(40);
      expect(o.jmax - o.jmin).toBeGreaterThanOrEqual(50);
      expect(o.s1 + 56).not.toBe(o.s2);
      expect(o.s3).toBeGreaterThanOrEqual(8);
      expect(o.s3).toBeLessThanOrEqual(55);
      expect(o.s4).toBeGreaterThanOrEqual(4);
      expect(o.s4).toBeLessThanOrEqual(27);

      // Ascending, non-overlapping, each >= 1000 wide, all above WireGuard's 1-4.
      let prevHi = 4;
      for (const h of [o.h1, o.h2, o.h3, o.h4]) {
        const [lo, hi] = h.split('-').map(Number);
        expect(lo).toBeGreaterThan(prevHi);
        expect(hi - lo).toBeGreaterThanOrEqual(1000);
        expect(hi).toBeLessThanOrEqual(2147483647);
        prevHi = hi;
      }
      for (const spec of [o.i1, o.i2, o.i3, o.i4, o.i5]) expect(spec).toMatch(/<r \d+>$/);

      expect(confKeys({ ...AmneziawgServerSchema.parse({}), ...o })).not.toEqual(
        expect.arrayContaining([expect.toBeOneOf(AWG3_KEYS)]),
      );
    }
  });
});

function ServerValues() {
  const server = useWatch({ name: 'settings.server' });
  return <output data-testid="server">{JSON.stringify(server)}</output>;
}

describe('AmneziaWG 2.0 button in the inbound form', () => {
  it('replaces a 3.1 set with one whose config a 2.0 client accepts', async () => {
    vi.spyOn(HttpUtil, 'get').mockResolvedValue(new Msg(true, '', { ready: true, blockers: [] }));
    const server = createDefaultAmneziawgInboundSettings().server;
    expect(confKeys(server)).toEqual(expect.arrayContaining(['HeaderProtectionKey']));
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
    fireEvent.click(await screen.findByRole('button', { name: 'Generate for AmneziaWG 2.0' }));
    await waitFor(() => {
      const current = JSON.parse(screen.getByTestId('server').textContent ?? '') as Server;
      const keys = confKeys(current);
      expect(keys).toEqual(expect.arrayContaining(['Jc', 'S3', 'S4', 'H1', 'I1', 'I5']));
      expect(keys).not.toEqual(expect.arrayContaining([expect.toBeOneOf(AWG3_KEYS)]));
    });
  });
});
