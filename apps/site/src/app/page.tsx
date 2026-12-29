import Link from "next/link";
import { OPERATED_BY, SUPPORT_EMAIL } from "@vamo/shared/legal";
import { CREATOR_SHARE_PERCENT, PLATFORM_COMMISSION_PERCENT } from "@vamo/shared/itinerary";
import HeroSection from "@/components/HeroSection";
import GlobalHeader from "@/components/GlobalHeader";

// ─── SVG Icons (inline, Lucide-style) ───────────────────
const IconCheck = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6L9 17l-5-5"/>
  </svg>
);
const IconShield = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  </svg>
);
const IconMap = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/>
    <line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>
  </svg>
);
const IconSearch = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
  </svg>
);
const IconStar = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
  </svg>
);
const IconLock = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
  </svg>
);
const IconPlane = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21 4 19.5 2.5 18 1 16 1 14.5 2.5L11 6 2.8 4.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 1 1 1 1 1-1v-3l3-2 5.2 7.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>
  </svg>
);
const IconVerified = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
    <polyline points="22 4 12 14.01 9 11.01"/>
  </svg>
);
const IconDollar = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
  </svg>
);
const IconCompass = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
  </svg>
);
const IconUsers = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);
const IconBarChart = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>
  </svg>
);
const IconMessageCircle = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
  </svg>
);
const IconTrendingUp = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>
  </svg>
);
const IconGlobe = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/>
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
  </svg>
);

export default function Home() {
  return (
    <>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 }}>
        <GlobalHeader variant="transparent" />
      </div>
      <HeroSection />

      {/* ═══ TRUST BAR ═══ */}
      <div className="trust-badge">
        <div className="trust-badge-item">
          <IconVerified />
          Itineraries reviewed before publishing
        </div>
        <div className="trust-badge-divider" />
        <div className="trust-badge-item">
          <IconMap />
          Tips from people who have been there
        </div>
        <div className="trust-badge-divider" />
        <div className="trust-badge-item">
          <IconLock />
          Secure checkout with Stripe
        </div>
      </div>

      {/* ═══ COMO FUNCIONA ═══ */}
      <section className="section" id="como-funciona">
        <div className="section-header">
          <div className="section-tag">How it works</div>
          <h2 className="section-title">Your trip in 4 steps</h2>
          <p className="section-subtitle">
            From planning to traveling in 4 simple steps
          </p>
        </div>
        <div className="steps-grid">
          <div className="step-card">
            <div className="step-number">1</div>
            <div className="step-icon"><IconSearch /></div>
            <h3>Explore</h3>
            <p>Browse detailed itineraries created by experienced travelers.</p>
          </div>
          <div className="step-card">
            <div className="step-number">2</div>
            <div className="step-icon"><IconStar /></div>
            <h3>Choose</h3>
            <p>Pick the itinerary that fits you and check what it includes.</p>
          </div>
          <div className="step-card">
            <div className="step-number">3</div>
            <div className="step-icon"><IconLock /></div>
            <h3>Buy</h3>
            <p>Buy the itinerary and get instant access to all of its content.</p>
          </div>
          <div className="step-card">
            <div className="step-number">4</div>
            <div className="step-icon"><IconPlane /></div>
            <h3>Travel!</h3>
            <p>Take the plan with you and enjoy your trip.</p>
          </div>
        </div>
      </section>

      {/* ═══ PARA VIAJANTES ═══ */}
      <section className="features-section" id="viajantes">
        <div className="section-header">
          <div className="section-tag">Travelers</div>
          <h2 className="section-title">Why choose VAMO?</h2>
          <p className="section-subtitle">
            What you need to plan your trip
          </p>
        </div>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon teal"><IconVerified /></div>
            <h3>Reviewed itineraries</h3>
            <p>Our team reviews every itinerary before it goes on sale.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon amber"><IconDollar /></div>
            <h3>First-hand tips</h3>
            <p>Get advice from people who visited the destination themselves.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon blue"><IconCompass /></div>
            <h3>Original itineraries</h3>
            <p>Each itinerary comes from a real trip, not from a generic list.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon green"><IconShield /></div>
            <h3>Secure checkout</h3>
            <p>Payments are processed by Stripe, with a clear refund policy.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon purple"><IconBarChart /></div>
            <h3>Easy planning</h3>
            <p>Spend less time researching with a day-by-day plan ready to follow.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon pink"><IconMessageCircle /></div>
            <h3>Support by email</h3>
            <p>Questions about a purchase? Write to our team.</p>
          </div>
        </div>
      </section>

      {/* ═══ PARA CRIADORES ═══ */}
      <section className="section" style={{ paddingBottom: 60 }}>
        <div className="creators-cta">
          <h2>Turn your trips into income</h2>
          <p>
            Create detailed itineraries, share your experience and earn on every sale. No upfront cost.
          </p>
          <Link href="/cadastro" className="btn-white">
            Start Creating →
          </Link>
          <div className="creators-benefits">
            <div className="creator-benefit"><IconCheck /> Free sign-up</div>
            <div className="creator-benefit"><IconDollar /> {CREATOR_SHARE_PERCENT}% of every sale</div>
            <div className="creator-benefit"><IconTrendingUp /> Sales dashboard</div>
            <div className="creator-benefit"><IconGlobe /> Travelers worldwide</div>
          </div>
        </div>
      </section>

      {/* ═══ FAQ ═══ */}
      <section className="section" id="faq">
        <div className="section-header">
          <div className="section-tag">Questions</div>
          <h2 className="section-title">Frequently asked questions</h2>
        </div>
        <div className="faq-list">
          <div className="faq-item">
            <div className="faq-question">What is VAMO?</div>
            <p className="faq-answer">
              VAMO is a marketplace where you find detailed travel itineraries created by experienced travelers.
            </p>
          </div>
          <div className="faq-item">
            <div className="faq-question">How does buying an itinerary work?</div>
            <p className="faq-answer">
              You get instant access to a digital guide. Each itinerary page shows what is included, such as the day-by-day plan, places to stay and tips. It is a digital product: flights, hotels and tickets are booked separately.
            </p>
          </div>
          <div className="faq-item">
            <div className="faq-question">Can I trust the itineraries?</div>
            <p className="faq-answer">
              Our team reviews every itinerary before it is published, and only people who bought it can leave a review.
            </p>
          </div>
          <div className="faq-item">
            <div className="faq-question">How do I become a creator?</div>
            <p className="faq-answer">
              Create an account in the creator portal, fill in your details and start building itineraries. After our review, they go on sale in the app.
            </p>
          </div>
          <div className="faq-item">
            <div className="faq-question">How much do creators earn?</div>
            <p className="faq-answer">
              Creators receive {CREATOR_SHARE_PERCENT}% of each sale and VAMO keeps {PLATFORM_COMMISSION_PERCENT}%.
            </p>
          </div>
        </div>
      </section>

      {/* ═══ FOOTER ═══ */}
      <footer className="footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="logo">
              VAM<span>O</span>
            </div>
            <p className="footer-desc">
              Travel itineraries created by people who have been there.
              Discover amazing destinations around the world.
            </p>
          </div>
          <div className="footer-column">
            <h4>Product</h4>
            <a href="#como-funciona">How it works</a>
            <a href="#viajantes">For travelers</a>
            <Link href="/criadores">For creators</Link>
            <Link href="/cadastro">Pricing</Link>
          </div>
          <div className="footer-column">
            <h4>Support</h4>
            <a href={`mailto:${SUPPORT_EMAIL}`}>Help Center</a>
            <a href={`mailto:${SUPPORT_EMAIL}`}>Contact us</a>
          </div>
          <div className="footer-column">
            <h4>Legal</h4>
            <a href="/termos">Terms of Use</a>
            <a href="/privacidade">Privacy Policy</a>
            <a href="/reembolsos">Refund Policy</a>
            <a href="/termos-criadores">Creator Terms</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 VAMO. All rights reserved.</span>
          <span>{OPERATED_BY}</span>
          <span>Made with ❤️ in Brazil</span>
        </div>
      </footer>
    </>
  );
}
