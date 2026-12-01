import { useTranslation } from 'react-i18next';
import { useFormContext } from 'react-hook-form';
import { Button } from 'antd';

import { PLAIN_WIREGUARD_OBFUSCATION } from '@/lib/xray/ax-awg-plain';

export function AxAwgPlainButton() {
  const { t } = useTranslation();
  const { setValue } = useFormContext();
  const turnOff = () => {
    for (const [field, value] of Object.entries(PLAIN_WIREGUARD_OBFUSCATION)) {
      setValue(`settings.server.${field}`, value, { shouldDirty: true });
    }
  };
  return <Button onClick={turnOff}>{t('pages.xray.amneziawg.axPlainWireguard')}</Button>;
}
