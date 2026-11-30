/** TXID validation shared by the donation form (client) and the server action. */
export const TX_PATTERNS: Record<string, { re: RegExp; hint: string }> = {
  hex: { re: /^[0-9a-fA-F]{64}$/, hint: "a 64-character code of letters a–f and numbers" },
  evm: { re: /^0x[0-9a-fA-F]{64}$/, hint: "a 66-character code starting with 0x" },
  tron: { re: /^(0x)?[0-9a-fA-F]{64}$/, hint: "a 64-character code of letters a–f and numbers" },
  sol: { re: /^[1-9A-HJ-NP-Za-km-z]{80,90}$/, hint: "a long code of about 87–88 letters and numbers" },
};

/** Donors often paste an explorer URL instead of the hash — pull the hash out. */
export function normalizeTxid(raw: string, txFormat: string) {
  let t = raw.trim();
  const m = t.match(/\/tx\/([^/?#\s]+)/) || t.match(/#\/transaction\/([^/?#\s]+)/) || t.match(/\/transaction\/([^/?#\s]+)/);
  if (m) t = m[1];
  if (txFormat === "evm" && /^[0-9a-fA-F]{64}$/.test(t)) t = "0x" + t;
  if (txFormat === "evm") t = t.toLowerCase();
  return t;
}

export function txidProblem(txid: string, coin: { txFormat: string; address: string; label: string }) {
  if (!txid) return "Enter the transaction ID from your wallet or exchange.";
  // normalizeTxid lower-cases EVM input, and EVM addresses are mixed-case checksums: compare case-insensitively.
  if (txid.toLowerCase() === coin.address.toLowerCase()) {
    return "That’s our wallet address, not your transaction ID. Find the TXID in your wallet’s transaction history.";
  }
  const p = TX_PATTERNS[coin.txFormat];
  if (!p || p.re.test(txid)) return "";
  const article = /^[AEIOU]/i.test(coin.label) ? "an" : "a";
  return `That doesn’t look like ${article} ${coin.label} transaction ID — it should be ${p.hint}.`;
}

export function explorerUrl(explorer: string, txid: string) {
  return explorer + encodeURIComponent(txid);
}
