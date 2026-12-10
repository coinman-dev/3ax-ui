import { Form } from 'antd';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { createDefaultAmneziawgInboundSettings } from '@/lib/xray/inbound-defaults';
import { genAmneziaWGConfig } from '@/lib/xray/inbound-link';
import AmneziawgFields from '@/pages/inbounds/form/protocols/amneziawg';
import type { AmneziawgInboundSettings } from '@/schemas/protocols/inbound/amneziawg';
import { HttpUtil, Msg } from '@/utils';
import { makeTestQueryClient, renderWithProviders } from './test-utils';

type Server = AmneziawgInboundSettings['server'];

function addressLines(server: Server): string[] {
  const conf = genAmneziaWGConfig({
    settings: {
      server,
      clients: [
        { email: 'peer', privateKey: 'clientPriv', allowedIPs: ['10.8.1.2/32', '2001:db8::2/128'] },
      ],
    } as unknown as AmneziawgInboundSettings,
    address: 'awg.example.test',
    port: 51820,
    peerIndex: 0,
  });
  return conf.split('\n').filter((line) => line.startsWith('Address'));
}

function ServerValues() {
  const server = useWatch({ name: 'settings.server' });
  return <output data-testid="server">{JSON.stringify(server)}</output>;
}

describe('Separate Address lines switch in the AmneziaWG inbound form', () => {
  it('turns the one-line dual-stack Address into one line per address', async () => {
    vi.spyOn(HttpUtil, 'get').mockResolvedValue(new Msg(true, '', { ready: true, blockers: [] }));
    const server = createDefaultAmneziawgInboundSettings().server;
    expect(addressLines(server)).toEqual(['Address = 10.8.1.2/32, 2001:db8::2/128']);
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
    const item = (await screen.findByText('Separate Address lines')).closest('.ant-form-item');
    fireEvent.click(item!.querySelector('button[role="switch"]')!);
    await waitFor(() => {
      const current = JSON.parse(screen.getByTestId('server').textContent ?? '') as Server;
      expect(addressLines(current)).toEqual([
        'Address = 2001:db8::2/128',
        'Address = 10.8.1.2/32',
      ]);
    });
  });
});
