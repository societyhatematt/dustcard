export type VibedCard = {
  id: string;
  status: string;
  type?: string;
  wallet_method?: string;
  first_topup_min_usd?: number;
  client_ref?: string;
  name?: string;
  email?: string;
  last4?: string;
  expiry?: string;
  balance_usd?: number;
  frozen?: boolean;
  activation_pending?: boolean;
  network?: string;
  created_at?: string;
};

export type VibedTransaction = {
  id: string;
  description: string;
  amount_usd: number;
  status: string;
  decline_reason: string | null;
  date: string;
};

export type VibedReveal = {
  number?: string;
  cvv?: string;
  expiry?: string;
  billing_address?: string;
  details_url?: string;
  name?: string;
};

export type VibedWalletCode = {
  id: string;
  status: "link" | "manual";
  wallet_link?: string;
};

export type VibedError = {
  status: number;
  code: string;
  message: string;
};
