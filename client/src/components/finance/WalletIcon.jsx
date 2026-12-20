import React from 'react';
import { Wallet } from 'lucide-react';
import { WALLET_ICONS } from './walletIcons';

export const WalletIcon = ({ icon, compact = false }) => {
  const Icon = WALLET_ICONS.find((item) => item.name === icon)?.icon || Wallet;
  return (
    <span className={compact ? 'wallet-icon wallet-compact' : 'wallet-icon'} data-wallet={icon} aria-hidden="true">
      <Icon size={compact ? 16 : 21} strokeWidth={1.85} />
    </span>
  );
};
