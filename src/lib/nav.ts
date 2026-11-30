// Header + mobile menu links, in the live site's exact order (T-012, P-01/P-02).
// Copied from the live header markup (_source/html/home.html, header.dch-root).

type NavLink = { href: string; label: string };

/** Category order as the live header lists it (not alphabetical). */
export const navCategories: NavLink[] = [
  ["health-medical-aid", "Health & Medical Aid"],
  ["education", "Education"],
  ["hunger-poverty-relief", "Hunger & Poverty Relief"],
  ["disaster-crisis-relief", "Disaster & Crisis Relief"],
  ["children-youth", "Children & Youth"],
  ["water-sanitation", "Water & Sanitation"],
  ["womens-empowerment", "Women’s Empowerment"],
  ["environment-conservation", "Environment & Conservation"],
  ["elderly-care", "Elderly Care"],
  ["refugee-displacement-support", "Refugee & Displacement Support"],
  ["animal-welfare", "Animal Welfare"],
  ["religion-faith-based-giving", "Religion & Faith-Based Giving"],
  ["arts-culture-humanities", "Arts, Culture & Humanities"],
  ["housing-homelessness", "Housing & Homelessness"],
  ["human-rights-legal-aid", "Human Rights & Legal Aid"],
  ["medical-research", "Medical Research"],
  ["press-freedom-journalism", "Press Freedom & Journalism"],
  ["addiction-recovery", "Addiction & Recovery"],
  ["veterans-support", "Veterans Support"],
].map(([slug, label]) => ({ href: `/causes/${slug}/`, label }));

const g = (slug: string, label: string): NavLink => ({ href: `/guides/${slug}/`, label });

export const navGuides = {
  startHere: [
    g("how-to-donate-crypto", "How to donate crypto"),
    g("which-crypto-network", "Which network to use"),
    g("find-transaction-id", "Find your transaction ID"),
    g("verify-crypto-donation", "Verify your donation"),
  ],
  help: [
    g("sent-crypto-wrong-network", "Sent on the wrong network?"),
    g("crypto-donation-receipt", "Your donation receipt"),
    g("monthly-crypto-donations", "Give monthly"),
    g("donate-crypto-anonymously", "Give anonymously"),
    g("hold-a-coin-we-dont-accept", "Hold a coin we don’t accept?"),
  ],
  coins: [
    g("how-to-donate-bitcoin", "Bitcoin (BTC)"),
    g("how-to-donate-ethereum", "Ethereum (ETH)"),
    g("how-to-donate-usdt", "USDT (TRC-20)"),
    g("how-to-donate-usdc", "USDC"),
    g("how-to-donate-xrp", "XRP"),
    g("how-to-donate-solana", "Solana (SOL)"),
    g("how-to-donate-bnb", "BNB"),
    g("how-to-donate-tron", "TRON (TRX)"),
    g("how-to-donate-dogecoin", "Dogecoin (DOGE)"),
  ],
  apps: [
    g("donate-crypto-from-coinbase", "Coinbase"),
    g("donate-crypto-from-binance", "Binance"),
    g("donate-crypto-from-metamask", "MetaMask"),
    g("donate-crypto-from-trust-wallet", "Trust Wallet"),
    g("donate-crypto-from-hardware-wallet", "Ledger, Trezor & Exodus"),
  ],
  tax: [
    g("crypto-donation-tax-us", "US tax guide"),
    g("crypto-charity-scams", "Crypto charity scams"),
    g("swap-or-donate-tax", "Swap or donate: tax"),
    g("year-end-crypto-giving", "Year-end giving 2026"),
    g("donating-from-outside-the-us", "Giving from outside the US"),
  ],
};

export const navAbout: NavLink[] = [
  { href: "/about/", label: "About us" },
  { href: "/impact/", label: "Our impact" },
  { href: "/how-we-vet-causes/", label: "How we vet causes" },
  g("what-happens-to-your-donation", "What happens to your donation"),
  { href: "/editorial-policy/", label: "Editorial policy" },
  { href: "/for-nonprofits/", label: "For nonprofits" },
  { href: "/contact/", label: "Contact" },
];

/** The live "Log In / Sign Up" slot. Donor accounts are phase 2 (D-03), so per Q-01 it tracks a donation. */
export const accountLink: NavLink = { href: "/track/", label: "Track Donation" };

/** Live "Donate Now" and "Donate now" links jump to the homepage donate card. */
export const donateHref = "/#dcStepBrowse";
