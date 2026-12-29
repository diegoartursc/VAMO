/**
 * Legal documents (US market) — single source of truth for the app and the site.
 *
 * DRAFT FOR ATTORNEY REVIEW. This text is not legal advice.
 * LEGAL_COMPANY holds the real company details; the governing-law state is still
 * to be confirmed by the attorney.
 * Bump LEGAL_VERSION and LEGAL_LAST_UPDATED together whenever any document changes
 * (LEGAL_VERSION is recorded at sign-up). The commission and payout hold come from
 * itinerary/commission.ts: changing them there changes the Creator Terms, so bump here too.
 */
import { CREATOR_SHARE_PERCENT, PAYOUT_HOLD_DAYS, PLATFORM_COMMISSION_PERCENT } from "../itinerary/commission";

export const LEGAL_VERSION = "2026-12-26";
export const LEGAL_LAST_UPDATED = "December 26, 2026";

/**
 * True when the accepted version is missing or older than the current one.
 * Versions are ISO dates, so text order is date order. A NEWER accepted version
 * counts as accepted: an app build that lags behind must not lock the person out.
 */
export function needsLegalReaccept(acceptedVersion: string | null | undefined): boolean {
    return !acceptedVersion || acceptedVersion < LEGAL_VERSION;
}

export const LEGAL_COMPANY = {
    /** Legal name of the LLC that operates VAMO, spelled exactly as registered. */
    company: "Araujos Business LLC",
    /** State where the LLC was formed (the office in Florida is only the address below). */
    formationState: "Wyoming",
    /** State whose law governs the Terms and where disputes are heard. */
    state: "Wyoming",
    /** Business mailing address. */
    address: "8200 NW 41st Street, 2nd Floor, Doral, FL 33166",
    /** Official support and privacy contact. */
    email: "contact@vamotrips.com",
} as const;

/** Single source for the public contact shown in the app, the site and emails. */
export const SUPPORT_EMAIL = LEGAL_COMPANY.email;

/** Discreet footer line. The brand is VAMO; the LLC only appears here and in the legal texts. */
export const OPERATED_BY = `VAMO is operated by ${LEGAL_COMPANY.company}`;

export type LegalDocKey = "terms" | "privacy" | "refunds" | "creators";

export interface LegalSection {
    heading: string;
    paragraphs: string[];
}

export interface LegalDoc {
    key: LegalDocKey;
    title: string;
    summary: string;
    sections: LegalSection[];
}

const P = LEGAL_COMPANY;

const TERMS: LegalDoc = {
    key: "terms",
    title: "Terms of Use",
    summary: "The rules for using VAMO to browse, buy and sell digital travel itineraries.",
    sections: [
        {
            heading: "1. About these Terms",
            paragraphs: [
                `VAMO is a marketplace for digital travel itineraries created by travelers ("Creators") and bought by other travelers ("Buyers"). VAMO is operated by ${P.company}, a ${P.formationState} limited liability company ("VAMO", "we", "us"). By creating an account, buying an itinerary or otherwise using the VAMO app or website (the "Service"), you agree to these Terms, our Privacy Policy and our Refund Policy. If you do not agree, do not use the Service.`,
                "You must be at least 18 years old to create an account or make a purchase.",
            ],
        },
        {
            heading: "2. Your account",
            paragraphs: [
                "You must give accurate information and keep your password secure. You are responsible for everything that happens under your account. Tell us right away at the support email below if you suspect unauthorized use.",
                "One person, one account. Creator features are an extension of your traveler account, not a separate account.",
            ],
        },
        {
            heading: "3. Buying an itinerary",
            paragraphs: [
                "An itinerary is a digital product: a guide with day-by-day plans, recommendations, cost references and tips written by a Creator. When you buy one, you get a personal, non-transferable, non-exclusive license to access and use it for your own travel, with lifetime access through your account for as long as the Service operates.",
                "Prices are shown in US dollars (or the currency shown at checkout). VAMO collects your payment through Stripe, keeps its commission and pays the Creator their share. VAMO never sees or stores your full card number. Taxes, if any, are shown at checkout.",
                "You may not copy, resell, redistribute, publicly post or share your purchased itinerary, except through the sharing features the Service provides.",
            ],
        },
        {
            heading: "4. What an itinerary is, and is not",
            paragraphs: [
                "Itineraries reflect the Creator's own trip and opinions. Prices, opening hours, availability, visa and entry rules, health and safety conditions change over time. VAMO and Creators do not guarantee that any information is current, complete or suitable for you. Always verify critical details (flights, bookings, entry requirements, safety) with official sources before you travel.",
                "Travel involves risk. You are solely responsible for your own travel decisions and safety. VAMO does not sell or arrange flights, hotels, tours or transportation, and is not a party to your bookings with third parties.",
            ],
        },
        {
            heading: "5. Content you submit",
            paragraphs: [
                "You keep ownership of content you submit (itineraries, photos, reviews, questions and answers). You grant VAMO a worldwide, non-exclusive, royalty-free license to host, display, reproduce, adapt (for formatting and translation) and promote that content in connection with operating and marketing the Service. For purchased itineraries, this license continues as needed to give Buyers the access they paid for.",
                "You promise that you own or have the rights to what you submit, that it is accurate to the best of your knowledge, that it does not infringe anyone's rights, and that it is not unlawful, misleading, hateful, harassing or sexually explicit.",
                "We may review, reject, remove or suspend content or accounts that violate these Terms or that we reasonably believe could harm users or VAMO.",
            ],
        },
        {
            heading: "6. Acceptable use",
            paragraphs: [
                "Do not: use the Service for anything unlawful; impersonate others; post fake reviews or manipulate ratings; scrape or copy the catalog; attempt to access other accounts or non-public areas; interfere with or overload the Service; upload malware; or circumvent payments (for example, by selling a VAMO itinerary outside the platform).",
            ],
        },
        {
            heading: "7. Creators",
            paragraphs: [
                "Creators who sell itineraries also agree to the Creator Terms. In case of conflict, the Creator Terms control for Creator activity.",
            ],
        },
        {
            heading: "8. Reviews and questions",
            paragraphs: [
                "Only Buyers can review an itinerary, and Creators cannot review their own. Reviews must be honest and based on your own experience. If you have a personal, family or business connection to the Creator or to VAMO, say so clearly in the review. No one may offer or accept money, refunds or other benefits in exchange for a positive or negative review.",
                "We may remove reviews that break these Terms, but we do not remove a review just because it is negative. Creators may answer questions about their itineraries; those answers are the Creator's own statements, not VAMO's.",
            ],
        },
        {
            heading: "9. Third-party services",
            paragraphs: [
                "The Service links to or depends on third parties (for example Stripe for payments, map and booking links added by Creators). We are not responsible for third-party sites, products or policies.",
            ],
        },
        {
            heading: "10. Intellectual property",
            paragraphs: [
                "The VAMO name, logo, app and site design, and software are owned by VAMO and its licensors. Except for the licenses described in these Terms, you get no rights in them. Creators keep the rights in their itineraries.",
            ],
        },
        {
            heading: "11. Copyright complaints",
            paragraphs: [
                `If you believe content on VAMO infringes your copyright, email ${P.email} with: your contact details; a description of the work; the location of the material; a statement that you have a good-faith belief the use is not authorized; and a statement, under penalty of perjury, that your notice is accurate and that you own or may act for the owner. We may remove material and terminate repeat infringers.`,
            ],
        },
        {
            heading: "12. Suspension and termination",
            paragraphs: [
                "You may stop using the Service and delete your account at any time in Profile → Account → Security. If you are a Creator, contact support so we can first close your itineraries and earnings. Deleting your account ends your access to the itineraries you bought. We may suspend or end your access if you violate these Terms, if required by law, or to protect users or the Service. Sections that by nature should survive (ownership, disclaimers, limitation of liability, disputes) survive termination.",
            ],
        },
        {
            heading: "13. Disclaimers",
            paragraphs: [
                'THE SERVICE AND ALL ITINERARIES ARE PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, ACCURACY AND NON-INFRINGEMENT, TO THE FULLEST EXTENT PERMITTED BY LAW. Some jurisdictions do not allow certain disclaimers, so some of this may not apply to you.',
            ],
        },
        {
            heading: "14. Limitation of liability",
            paragraphs: [
                "TO THE FULLEST EXTENT PERMITTED BY LAW, VAMO AND ITS OWNERS, OFFICERS AND EMPLOYEES WILL NOT BE LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL OR PUNITIVE DAMAGES, OR FOR LOSS OF PROFITS, DATA OR GOODWILL, OR FOR ANY LOSS ARISING FROM YOUR TRAVEL. OUR TOTAL LIABILITY FOR ANY CLAIM RELATED TO THE SERVICE WILL NOT EXCEED THE GREATER OF THE AMOUNT YOU PAID VAMO IN THE 12 MONTHS BEFORE THE CLAIM OR US$100.",
            ],
        },
        {
            heading: "15. Indemnity",
            paragraphs: [
                "You agree to defend and indemnify VAMO against claims, damages and costs (including reasonable attorneys' fees) arising from content you submit or your breach of these Terms or the law.",
            ],
        },
        {
            heading: "16. Governing law and disputes",
            paragraphs: [
                `These Terms are governed by the laws of the State of ${P.state}, without regard to conflict-of-law rules. Before filing a claim, please contact us at ${P.email} and give us 30 days to try to resolve it informally. Any dispute that is not resolved will be brought in the state or federal courts located in ${P.state}, and you and VAMO consent to that venue. Nothing here limits consumer rights that cannot be waived under your local law.`,
            ],
        },
        {
            heading: "17. Changes to the Service and these Terms",
            paragraphs: [
                "We may update the Service and these Terms. If we make material changes, we will notify you in the app or by email before they take effect and may ask you to accept the updated Terms before you continue. If you do not agree, you can stop using the Service and delete your account. Changes do not apply to disputes that arose before they took effect.",
            ],
        },
        {
            heading: "18. Contact",
            paragraphs: [`${P.company}, ${P.address}. Email: ${P.email}.`],
        },
    ],
};

const PRIVACY: LegalDoc = {
    key: "privacy",
    title: "Privacy Policy",
    summary: "What personal information VAMO collects, why, who sees it, and your choices.",
    sections: [
        {
            heading: "1. Who we are",
            paragraphs: [
                `${P.company}, a ${P.formationState} limited liability company ("VAMO"), operates the VAMO app and website. This policy explains how we handle personal information when you use them. Contact: ${P.email}, ${P.address}.`,
            ],
        },
        {
            heading: "2. Information we collect",
            paragraphs: [
                "Account information: name, email address, password (stored only as a one-way hash), phone number if you add it, and profile photo or bio if you add them.",
                "Content you provide: itineraries, photos and files you upload, reviews, questions and answers, support messages, and your own saved items, favorites and customized itinerary versions.",
                "Purchase information: which itineraries you bought, amounts, currency and dates. Card details are entered on Stripe's checkout and are handled by Stripe; we receive a payment confirmation and limited details such as payment status, not your full card number.",
                "Creator information: if you become a Creator, the information needed to review your itineraries, including any proof of travel you upload, and a record of your sales and payouts. Stripe collects your identity, bank and tax details directly when you set up payouts; we receive your account status and the information needed to pay you and meet tax reporting duties.",
                "Technical information: device and browser type, app version, IP address, and basic logs needed to run, secure and debug the Service. On our website, we also measure page views and a few actions (such as adding an itinerary to the cart), without your name, email or account ID.",
            ],
        },
        {
            heading: "3. How we use it",
            paragraphs: [
                "To provide the Service (create and secure your account, process purchases, deliver your itineraries, show Creator sales and reviews); to send transactional emails (welcome, purchase confirmation, password reset and security notices, review and sale notices); to review content and prevent fraud and abuse; to provide support; to improve the Service; and to comply with the law.",
                "We send marketing or newsletter emails only if you opt in, and you can opt out at any time.",
            ],
        },
        {
            heading: "4. Who we share it with",
            paragraphs: [
                "We do not sell your personal information, and we do not share it for cross-context behavioral advertising.",
                "We share it only with service providers that help us run VAMO and are bound to protect it: payment processing (Stripe), hosting, database and file storage (cloud infrastructure providers), website analytics (Vercel), and email delivery. We also share it when required by law, to protect rights and safety, or in a merger or sale of the business.",
                "What other users see: Creators' public profile and itineraries are visible to everyone. Reviews and questions are public and show the name and photo from your profile. In their sales dashboard, Creators see a Buyer's first name and last initial, not the Buyer's contact details.",
            ],
        },
        {
            heading: "5. Cookies and similar technologies",
            paragraphs: [
                "We use local storage and similar technologies to keep you signed in and remember preferences. We do not use third-party advertising cookies, and our website analytics does not use cookies. Our payment provider may set its own cookies on its checkout pages.",
            ],
        },
        {
            heading: "6. How long we keep it",
            paragraphs: [
                "We keep account and purchase information while your account is open and as needed to meet legal, tax, accounting and dispute-resolution obligations. When you delete your account, we remove your name, email, password, photos and bio from your profile and delete your saved items, trip files, checklists and customized itinerary versions.",
                "We keep sales and payment records, without your name or email in our own database, for tax, accounting, refund and dispute purposes. Reviews you posted stay on the itinerary under \"Former traveler\", and questions you asked stay under \"Deleted user\"; email us if you want their text removed too. Stripe keeps its own payment records under its privacy policy.",
            ],
        },
        {
            heading: "7. Security",
            paragraphs: [
                "We use industry-standard safeguards, including encryption in transit, hashed passwords and access controls. No system is perfectly secure; please use a strong, unique password.",
            ],
        },
        {
            heading: "8. Your choices and rights",
            paragraphs: [
                `You can access, correct or delete much of your information in the app (Profile → Account), and delete your account yourself in Profile → Account → Security. If you are a Creator, email us to delete your account, because open sales and earnings must be closed first. You can also email ${P.email} to request a copy of your data, correction or deletion, or to opt out of marketing. We will respond within the time required by law (45 days for California requests, extendable once).`,
                "California residents (CCPA/CPRA): in the last 12 months we collected identifiers (such as name, email and IP address), commercial information (purchases and sales), internet activity (basic usage and logs), and content you submitted. The sources, purposes and recipients are described in sections 2 to 4. We use account sign-in details only to provide and secure the Service. You have the right to know what personal information we collect, use and disclose; to request deletion and correction; to opt out of the sale or sharing of personal information (we do neither); and not to be discriminated against for exercising these rights. Residents of other states with similar laws (such as Colorado, Connecticut, Virginia and Texas) have comparable rights, and we honor them. You may use an authorized agent; we may need to verify your identity. If we decline your request, you can appeal by replying to our decision.",
            ],
        },
        {
            heading: "9. Children",
            paragraphs: [
                "VAMO is not for anyone under 18, and we do not knowingly collect personal information from children under 13. If you believe a child has given us information, email us and we will delete it.",
            ],
        },
        {
            heading: "10. International users and data location",
            paragraphs: [
                "VAMO is operated from the United States and your information is processed and stored mainly in the United States. Members of our team and some service providers may access it from other countries. If you use VAMO from outside the United States, you understand your information will be transferred there.",
            ],
        },
        {
            heading: "11. Changes to this policy",
            paragraphs: [
                "We may update this policy. We will post the new version with a new date and, for material changes, notify you in the app or by email.",
            ],
        },
        {
            heading: "12. Contact",
            paragraphs: [`Questions or requests: ${P.email}, ${P.company}, ${P.address}.`],
        },
    ],
};

const REFUNDS: LegalDoc = {
    key: "refunds",
    title: "Refund Policy",
    summary: "When you can get your money back for a digital itinerary.",
    sections: [
        {
            heading: "1. The basics",
            paragraphs: [
                "Itineraries are digital products delivered immediately after purchase, so we cannot take them back once you have used them. We still want you to feel safe buying on VAMO, so we refund in the situations below.",
            ],
        },
        {
            heading: "2. You can get a full refund if",
            paragraphs: [
                "You request it within 7 days of purchase and you have not opened the full itinerary content; or",
                "The itinerary is materially different from its listing (for example, a day-by-day section, module or content shown in the listing is missing or empty), or it cannot be opened or used because of a technical problem we cannot fix within a reasonable time; or",
                "You were charged more than once for the same itinerary, or by mistake; or",
                "The itinerary became unavailable before your purchase was completed. In this case we start the refund automatically.",
            ],
        },
        {
            heading: "3. What is not refundable",
            paragraphs: [
                "A change of mind after you have accessed the content, trips you cancel or change, differences between your own experience and the Creator's, or third-party changes such as prices, closures or availability (itineraries reflect a point in time).",
            ],
        },
        {
            heading: "4. How to request a refund",
            paragraphs: [
                `Email ${P.email} from the address on your account with the itinerary name and a short description of the problem. We aim to reply within 3 business days.`,
                "Approved refunds go back to your original payment method through Stripe. Your bank may take 5–10 business days to show it. When a purchase is fully refunded, your access to that itinerary ends and the Creator's earnings from that sale are reversed. If we agree on a partial refund, you keep your access and the Creator's earnings are reduced in proportion.",
            ],
        },
        {
            heading: "5. Bank disputes (chargebacks)",
            paragraphs: [
                "If something is wrong with a purchase, please contact us first; it is usually the fastest way to fix it. You always keep the right to dispute a charge with your bank or card issuer. If you do, we may send them the records of that purchase. You keep access while the dispute is open. If it is decided in your favor, your access to that itinerary ends.",
            ],
        },
        {
            heading: "6. Canceling and your rights",
            paragraphs: [
                "VAMO is a one-time purchase, not a subscription, so there is nothing to cancel or auto-renew. This policy does not limit any refund or consumer right you have under applicable law.",
            ],
        },
    ],
};

const CREATORS: LegalDoc = {
    key: "creators",
    title: "Creator Terms",
    summary: "Extra terms for travelers who publish and sell itineraries on VAMO.",
    sections: [
        {
            heading: "1. Applies to Creators",
            paragraphs: [
                "These terms apply when you create, submit or sell itineraries on VAMO, in addition to the Terms of Use. You must be at least 18 years old and able to enter a binding agreement.",
            ],
        },
        {
            heading: "2. Original, truthful content",
            paragraphs: [
                "You must only submit itineraries based on a trip you actually took (you may be asked to provide proof of travel), written in your own words, with photos you own or have the right to use. Do not copy other guides, websites or books. Disclose whether costs are estimated or verified, and do not mislead Buyers about what the itinerary includes. If you received a free or discounted stay, tour, meal or any payment from a business you recommend, say so clearly in the itinerary.",
                "Each active module you enable is a promise to Buyers. Itineraries must be complete for every module you turn on.",
            ],
        },
        {
            heading: "3. Review and publishing",
            paragraphs: [
                "Every itinerary is reviewed by VAMO before it is published. We may approve it, request changes or reject it, and we may unpublish an itinerary later if it violates these terms, receives well-founded complaints, or contains outdated or unsafe information. Approval is not an endorsement or guarantee of accuracy.",
            ],
        },
        {
            heading: "4. License and ownership",
            paragraphs: [
                "You keep ownership of your itineraries. You give VAMO a worldwide, non-exclusive license to host, display, promote, format, translate and sell access to them on the platform and in VAMO marketing. Buyers who purchased keep their access even if you later unpublish or delete the itinerary, unless it must be removed for legal reasons.",
            ],
        },
        {
            heading: "5. Price, commission and payouts",
            paragraphs: [
                `You set the price of your itinerary within the limits shown in the app. VAMO keeps a platform commission of ${PLATFORM_COMMISSION_PERCENT}% of the itinerary price on each sale, and you receive the remaining ${CREATOR_SHARE_PERCENT}%. VAMO pays the card payment-processing fees from its commission, so they are not deducted from your ${CREATOR_SHARE_PERCENT}%. Your price, commission and earnings for every sale are shown in your Creator dashboard, and we will give notice before changing the rate for future sales.`,
                `Payouts are made through Stripe Connect. You need a Stripe payout account and must complete Stripe's identity, bank and tax steps. Your earnings from a sale are released ${PAYOUT_HOLD_DAYS} days after the purchase and then sent to your payout account, unless the sale was refunded or is in dispute. If your payout account is not ready, your earnings stay on hold until it is. Your bank and Stripe set how long the money takes to arrive.`,
                "Refunds and disputes: if a sale is refunded or lost in a bank dispute, your earnings from that sale are reduced or reversed in proportion, even if they were already paid out. While a dispute is open, unpaid earnings from that sale stay on hold. If we cannot recover the amount from your payout account, we may deduct it from your future earnings. We may also withhold earnings connected to fraud or a breach of these terms while we investigate.",
            ],
        },
        {
            heading: "6. Taxes and Creators outside the United States",
            paragraphs: [
                "You are an independent seller, not an employee, partner or agent of VAMO. You are responsible for reporting and paying your own taxes. We or Stripe may ask you for a tax form before paying you: usually Form W-9 if you are a U.S. person (including U.S. citizens and residents living abroad), or a Form W-8 (such as W-8BEN) if you are not.",
                "Where the law requires it, we or Stripe on our behalf will report your earnings to tax authorities and send you a form such as a Form 1099, and we may withhold tax. Please keep your tax information current.",
                "Payouts are available only in countries where our payment setup supports them, and not every country is supported today. If you live outside the United States, contact support before you publish to confirm that we can pay you. If we cannot, your earnings stay recorded in your account while we look for a lawful way to pay you.",
            ],
        },
        {
            heading: "7. Customer questions and support",
            paragraphs: [
                "Please answer Buyers' questions about your itineraries promptly and politely. Do not move Buyers off the platform to sell them directly, and do not ask for their personal contact details.",
            ],
        },
        {
            heading: "8. Responsibility",
            paragraphs: [
                "You are responsible for the accuracy and legality of your itineraries and for any claim that your content infringes third-party rights. You agree to indemnify VAMO as stated in the Terms of Use.",
            ],
        },
        {
            heading: "9. Ending your participation",
            paragraphs: [
                `You may stop selling at any time by pausing your itineraries or contacting ${P.email}. We may suspend or remove Creators who breach these terms. Earnings already owed for valid, non-refunded sales will still be paid.`,
            ],
        },
    ],
};

export const LEGAL_DOCS: Record<LegalDocKey, LegalDoc> = {
    terms: TERMS,
    privacy: PRIVACY,
    refunds: REFUNDS,
    creators: CREATORS,
};

export const LEGAL_DOC_ORDER: LegalDocKey[] = ["terms", "privacy", "refunds", "creators"];

export function isLegalDocKey(value: unknown): value is LegalDocKey {
    return typeof value === "string" && value in LEGAL_DOCS;
}
