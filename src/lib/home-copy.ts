/** Homepage copy carried over verbatim from the original site. */

export const vettingChecks = [
  {
    title: "We verify it's real",
    text: "Before listing, we confirm the organization or activity is genuine — checking official registration where one exists, an official web presence, and independent reporting outside of what the org publishes about itself.",
  },
  {
    title: "We check every claim",
    text: "Cause descriptions are written by us and checked against public reporting — news coverage, government or UN data — not accepted as self-submitted copy we can't verify.",
  },
  {
    title: "We verify every address",
    text: "Every receiving address is one we or a verified partner directly control — never a self-submitted address we haven't checked ourselves.",
  },
  {
    title: "We re-check listings over time",
    text: "Situations change — conflicts end, crises resolve. Listed causes are periodically re-checked against current reporting, and updated or removed if they go stale.",
  },
];

export const howItWorks = [
  { title: "Choose a cause", text: "Search or browse by category to find exactly where you want your gift to go." },
  { title: "Pick your crypto", text: "Choose from Bitcoin, Ethereum, and 7 other supported cryptocurrencies." },
  {
    title: "Send directly",
    text: "We show you our verified address and QR code for that currency — no card network or payment processor involved.",
  },
  {
    title: "Confirm on-chain",
    text: "Submit your transaction ID and we verify it against the blockchain directly. You can also leave an optional message for our team at this step.",
  },
];

export const whyCrypto = [
  { title: "No conversion needed.", text: "You give the crypto itself — no selling it on an exchange first." },
  { title: "Full transparency.", text: "Every confirmed donation can be independently verified on a public block explorer." },
  {
    title: "Potential tax benefits.",
    text: "In the US, giving crypto you’ve held for more than a year can avoid the capital gains tax you’d pay by selling it first. Rules differ elsewhere — speak with a tax advisor.",
  },
  {
    title: "Zero platform fee.",
    text: "We don't take a cut — everything you send (after the blockchain’s own network fee) is recorded for the cause you picked.",
  },
];

export const homeFaq = [
  {
    q: "Is my donation refundable?",
    a: "No. Like all blockchain transactions, crypto donations cannot be reversed once confirmed — please double-check the amount and cause before sending.",
  },
  {
    q: "How is my donation matched to the cause I picked?",
    a: "Your transaction ID is matched against the address and amount for the cause you selected, then verified directly on the blockchain before being marked confirmed.",
  },
  {
    q: "When does my donation reach the cause?",
    a: "Within 24 hours of our team confirming your donation on the blockchain, we convert it and send it by bank transfer to the registered bank account of the partner organization behind the cause you chose. Only blockchain network fees apply. If you add the Amplify Fund, that part is shared across all causes at the end of each month.",
  },
  {
    q: "Do you take a platform fee?",
    a: "No. We don't deduct a platform fee from any donation — network fees charged by the blockchain itself still apply, as they do with any crypto transaction.",
  },
  {
    q: "What is the Amplify Fund?",
    a: "It's an optional 5% you can add on top of your donation. Amplify contributions from every donor who opts in are pooled together and distributed proportionally across all causes at the end of each month — so causes that get fewer direct donations still receive some support. It's real money from real donors, not a matching gift funded by us.",
  },
  {
    q: "Can I get a tax receipt?",
    a: "Yes — add your email at the confirmation step and we'll email a receipt once your gift is verified on-chain. DonatewithCrypto is a program of Global Relief Group, a US 501(c)(3), so gifts may be tax-deductible for US taxpayers; outside the US it depends on your country's rules. The IRS treats crypto as property — for a gift worth more than $5,000 you'll generally need a qualified appraisal and IRS Form 8283. Check with a tax advisor for your situation.",
  },
  {
    q: "What if I send on the wrong network?",
    a: "Each coin shows the one network we accept (for example, USDT is TRON / TRC-20 only). Blockchain transfers can't be reversed, so a coin sent on a different network may be lost. If it happens, contact us with your transaction ID straight away — recovery is sometimes possible, but it isn't guaranteed.",
  },
  {
    q: "What if I send the wrong amount?",
    a: "Your donation is still confirmed for whatever amount actually arrives on-chain — just note that crypto prices move, so the USD-equivalent value may differ slightly from what you entered.",
  },
];

export const featuredCountries = [
  "united-states",
  "united-kingdom",
  "germany",
  "indonesia",
  "bangladesh",
  "canada",
  "romania",
  "india",
  "tunisia",
  "nigeria",
];

/** "How they receive funds" line in the donate card's partner box (live: DC_PARTNER_FUNDS_LINE). */
export const partnerFundsLine =
  "Donations are received in crypto into Global Relief Group's verified wallets. Within 24 hours of confirmation, they are converted and sent to {name} by bank transfer, into its registered bank account. The partner never needs a crypto wallet.";

/** Homepage "Global reach" map: country positions (viewBox 1000×372.2) and donor-region hubs, from the live map script. */
export const reachHubs: Record<string, [number, number]> = {"North America":[208.3,105.5],"Latin America":[319.4,258.3],"Europe":[500.0,77.8],"Africa":[522.2,202.8],"Middle East":[611.1,144.4],"South Asia":[688.9,158.3],"East Asia":[819.4,125.0],"Oceania":[861.1,291.6]};
export const reachCoords: Record<string, [number, number]> = {"Afghanistan":[655.8,122.6],"Armenia":[597.2,105.0],"Australia":[845.5,287.7],"Bangladesh":[723.0,150.4],"Belarus":[549.9,68.0],"Bolivia":[292.7,263.1],"Brazil":[324.8,246.7],"Bulgaria":[542.2,97.9],"Burkina Faso":[467.3,182.5],"Cambodia":[763.5,181.4],"Cameroon":[507.3,200.9],"Canada":[177.8,61.1],"Central African Republic":[528.8,198.5],"Chad":[523.8,174.1],"Colombia":[269.2,205.8],"Costa Rica":[238.4,189.0],"Democratic Republic of the Congo":[537.7,224.6],"Djibouti":[590.3,184.0],"Ethiopia":[582.1,192.6],"Finland":[545.0,37.5],"France":[478.9,87.2],"Germany":[500.8,74.6],"Ghana":[468.8,194.6],"Greece":[534.9,107.4],"Guatemala":[221.2,173.1],"Haiti":[270.4,164.2],"Honduras":[231.7,175.5],"India":[693.3,153.0],"Indonesia":[786.1,223.6],"Israel":[569.5,129.2],"Italy":[506.2,95.9],"Japan":[852.4,116.6],"Jordan":[574.4,129.9],"Kenya":[577.2,215.0],"Lebanon":[571.9,122.5],"Madagascar":[601.9,270.4],"Malawi":[567.2,253.3],"Mali":[462.4,168.7],"Mexico":[187.3,150.2],"Moldova":[551.1,85.5],"Morocco":[448.8,133.7],"Mozambique":[570.8,264.5],"Myanmar":[740.3,158.3],"Nepal":[705.6,138.2],"Netherlands":[487.5,71.4],"Niger":[498.1,168.5],"Nigeria":[494.4,190.1],"Pakistan":[665.0,133.4],"Palestine":[570.0,128.1],"Papua New Guinea":[873.1,235.1],"Peru":[265.6,242.2],"Philippines":[811.1,181.9],"Poland":[525.9,71.8],"Portugal":[449.8,106.6],"Romania":[541.5,89.3],"Somalia":[599.2,203.5],"South Africa":[542.0,297.1],"South Korea":[827.3,115.5],"South Sudan":[556.1,196.4],"Spain":[462.2,104.6],"Sri Lanka":[696.3,195.3],"Sudan":[555.2,172.2],"Sweden":[518.3,42.2],"Syria":[579.3,119.4],"Tanzania":[568.8,234.0],"Thailand":[752.8,175.0],"Tunisia":[498.7,121.7],"Turkey":[570.5,108.4],"Tuvalu":[970.0,240.3],"Uganda":[562.1,213.1],"Ukraine":[559.4,80.6],"United Kingdom":[464.8,67.0],"United States":[198.6,106.9],"Vanuatu":[935.9,259.0],"Venezuela":[288.4,196.8],"Vietnam":[767.5,170.4],"Yemen":[604.3,172.5],"Zambia":[549.2,253.9],"Zimbabwe":[555.0,269.2]};
