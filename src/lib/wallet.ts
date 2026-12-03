// Wallet address format checks for the dashboard (D-28). This catches typos and the wrong network before a
// donor is ever shown the address. It checks the shape only; it cannot know whether we control the wallet,
// so the dashboard still asks for a small test transfer before a coin goes live.

const B58 = "1-9A-HJ-NP-Za-km-z";

const BY_COIN: Record<string, { re: RegExp; hint: string }> = {
  btc: { re: new RegExp(`^(bc1[ac-hj-np-z02-9]{11,87}|[13][${B58}]{25,34})$`), hint: "a Bitcoin address starting with bc1, 1 or 3" },
  doge: { re: new RegExp(`^[DA9][${B58}]{33}$`), hint: "a Dogecoin address starting with D (34 characters)" },
  xrp: { re: new RegExp(`^r[${B58}]{24,34}$`), hint: "an XRP address starting with r" },
  sol: { re: new RegExp(`^[${B58}]{32,44}$`), hint: "a Solana address (32 to 44 characters)" },
};

const BY_FORMAT: Record<string, { re: RegExp; hint: string }> = {
  evm: { re: /^0x[0-9a-fA-F]{40}$/, hint: "an address starting with 0x followed by 40 hex characters" },
  tron: { re: new RegExp(`^T[${B58}]{33}$`), hint: "a TRON address starting with T (34 characters)" },
};

/** Returns a message for the admin, or null when the address looks right for this coin. */
export function addressProblem(coin: { key: string; label: string; txFormat: string }, address: string): string | null {
  const rule = BY_COIN[coin.key] ?? BY_FORMAT[coin.txFormat];
  if (rule) return rule.re.test(address) ? null : `That doesn’t look like ${rule.hint}. Check you copied the full ${coin.label} address.`;
  return /^[A-Za-z0-9]{20,120}$/.test(address) ? null : "Addresses are 20 to 120 letters and numbers.";
}
