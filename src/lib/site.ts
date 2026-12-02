export const site = {
  name: "DonatewithCrypto",
  tagline: "Give crypto directly to causes worldwide.",
  slogan: "Where crypto meets compassion",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://donatewithcrypto.co").replace(/\/$/, ""),
  email: "info@donatewithcrypto.co",
  org: {
    legalName: "Global Relief Group",
    ein: "27-3281810",
    status: "501(c)(3) nonprofit",
    founded: 1999,
    street: "428 J St, 4th Floor",
    city: "Sacramento",
    region: "CA",
    postalCode: "95814",
    country: "US",
  },
} as const;

export const mainNav = [
  { href: "/causes/", label: "Causes" },
  { href: "/donate-by-country/", label: "Countries" },
  { href: "/guides/", label: "Guides" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/about/", label: "About" },
  { href: "/faq/", label: "FAQ" },
] as const;

export const footerNav = [
  {
    title: "Give",
    links: [
      { href: "/donate/", label: "Donate now" },
      { href: "/causes/", label: "All causes" },
      { href: "/donate-by-country/", label: "Donate by country" },
      { href: "/track/", label: "Track a donation" },
    ],
  },
  {
    title: "Learn",
    links: [
      { href: "/guides/", label: "Guides" },
      { href: "/guides/how-to-donate-crypto/", label: "How to donate crypto" },
      { href: "/guides/which-crypto-network/", label: "Which network to use" },
      { href: "/faq/", label: "FAQ" },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/about/", label: "About us" },
      { href: "/how-we-vet-causes/", label: "How we vet causes" },
      { href: "/impact/", label: "Impact & annual report" },
      { href: "/editorial-policy/", label: "Editorial policy" },
      { href: "/for-nonprofits/", label: "For nonprofits" },
      { href: "/contact/", label: "Contact" },
    ],
  },
] as const;

export const legalNav = [
  { href: "/terms-of-use/", label: "Terms of Use" },
  { href: "/privacy-policy/", label: "Privacy Policy" },
  { href: "/cookie-policy/", label: "Cookie Policy" },
  { href: "/accessibility/", label: "Accessibility" },
] as const;

export const contactTopics = [
  "General question",
  "Donation or tax receipt",
  "Apply as a cause",
  "Press & media",
  "Something else",
] as const;
