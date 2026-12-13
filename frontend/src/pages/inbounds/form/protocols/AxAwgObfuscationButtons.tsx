import { useTranslation } from 'react-i18next';
import { useFormContext } from 'react-hook-form';
import { Button } from 'antd';

import type { AwgObfuscation } from '@/lib/xray/amneziawg-obfuscation';
import { generateAwgObfuscation20 } from '@/lib/xray/ax-awg-obfuscation20';
import { PLAIN_WIREGUARD_OBFUSCATION } from '@/lib/xray/ax-awg-plain';

function useSetObfuscation() {
  const { setValue } = useFormContext();
  return (obfuscation: AwgObfuscation) => {
    for (const [field, value] of Object.entries(obfuscation)) {
      setValue(`settings.server.${field}`, value, { shouldDirty: true });
    }
  };
}

export function AxAwg20Button() {
  const { t } = useTranslation();
  const setObfuscation = useSetObfuscation();
  return (
    <Button onClick={() => setObfuscation(generateAwgObfuscation20())}>
      {t('pages.xray.amneziawg.axAwg20')}
    </Button>
  );
}

export function AxAwgPlainButton() {
  const { t } = useTranslation();
  const setObfuscation = useSetObfuscation();
  return (
    <Button onClick={() => setObfuscation(PLAIN_WIREGUARD_OBFUSCATION)}>
      {t('pages.xray.amneziawg.axPlainWireguard')}
    </Button>
  );
}
