import Link from "next/link";
import { OPERATED_BY, SUPPORT_EMAIL } from "@vamo/shared/legal";
import { BASE_CURRENCY_SYMBOL, CREATOR_SHARE_PERCENT, PAYOUT_HOLD_DAYS } from "@vamo/shared/itinerary";

export default function CriadoresPage() {
    return (
        <>
            <header className="header">
                <nav className="nav">
                    <Link href="/" className="logo">VAM<span>O</span></Link>
                    <div className="nav-links">
                        <Link href="/" className="nav-link">Home</Link>
                        <Link href="/criadores" className="nav-link" style={{ color: 'var(--primary)' }}>For Creators</Link>
                        <Link href="/login" className="nav-cta">Sign in →</Link>
                    </div>
                </nav>
            </header>

            {/* Hero */}
            <section className="hero">
                <div className="hero-content">
                    <div className="hero-badge">🗺️ Creator Portal</div>
                    <h1>
                        Turn your trips<br />
                        into <span className="highlight">income</span>
                    </h1>
                    <p>
                        Create detailed itineraries from your own travels and earn on every sale in the VAMO app.
                    </p>
                    <div className="hero-actions">
                        <Link href="/cadastro" className="btn-primary">Get Started for Free</Link>
                        <Link href="/dashboard" className="btn-secondary">Go to My Dashboard →</Link>
                    </div>

                    <div className="stats-bar">
                        <div className="stat-item">
                            <div className="stat-value">{CREATOR_SHARE_PERCENT}%</div>
                            <div className="stat-label">Yours on every sale</div>
                        </div>
                        <div className="stat-item">
                            <div className="stat-value">{BASE_CURRENCY_SYMBOL}0</div>
                            <div className="stat-label">Upfront cost</div>
                        </div>
                        <div className="stat-item">
                            <div className="stat-value">{PAYOUT_HOLD_DAYS} days</div>
                            <div className="stat-label">From sale to payout release</div>
                        </div>
                    </div>
                </div>
            </section>

            {/* How it works for creators */}
            <section className="section">
                <div className="section-header">
                    <div className="section-tag">📋 For creators</div>
                    <h2 className="section-title">How it works for you</h2>
                    <p className="section-subtitle">Create, publish and earn from your itineraries</p>
                </div>
                <div className="steps-grid">
                    <div className="step-card">
                        <div className="step-number">1</div>
                        <div className="step-icon">📝</div>
                        <h3>Create your account</h3>
                        <p>Sign up for free and fill in your creator profile.</p>
                    </div>
                    <div className="step-card">
                        <div className="step-number">2</div>
                        <div className="step-icon">🗺️</div>
                        <h3>Build your itinerary</h3>
                        <p>Use our editor to create day-by-day itineraries.</p>
                    </div>
                    <div className="step-card">
                        <div className="step-number">3</div>
                        <div className="step-icon">📢</div>
                        <h3>Publish</h3>
                        <p>After our review, your itinerary goes on sale in the app.</p>
                    </div>
                    <div className="step-card">
                        <div className="step-number">4</div>
                        <div className="step-icon">💰</div>
                        <h3>Earn</h3>
                        <p>Receive {CREATOR_SHARE_PERCENT}% of every sale.</p>
                    </div>
                </div>
            </section>

            {/* Benefits */}
            <section className="features-section">
                <div className="section-header">
                    <div className="section-tag">💎 Benefits</div>
                    <h2 className="section-title">Why create on VAMO?</h2>
                </div>
                <div className="features-grid">
                    <div className="feature-card">
                        <div className="feature-icon teal">💰</div>
                        <h3>You keep {CREATOR_SHARE_PERCENT}%</h3>
                        <p>You set the price and keep most of every sale.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon amber">📊</div>
                        <h3>Creator dashboard</h3>
                        <p>Track your sales, reviews and revenue.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon blue">✏️</div>
                        <h3>Powerful editor</h3>
                        <p>Editable sections for days, activities, lodging, costs, checklist and more.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon green">🌍</div>
                        <h3>Global reach</h3>
                        <p>Your itineraries are available to travelers anywhere.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon purple">🔒</div>
                        <h3>Content protection</h3>
                        <p>The full content is only available to people who bought it.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon pink">💬</div>
                        <h3>Support for creators</h3>
                        <p>Write to our team whenever you need help.</p>
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="section">
                <div className="creators-cta">
                    <h2>Ready to start? 🚀</h2>
                    <p>
                        No upfront cost. Sign up and start sharing your travels.
                    </p>
                    <Link href="/cadastro" className="btn-white">
                        Create My Free Account →
                    </Link>
                </div>
            </section>

            {/* Footer */}
            <footer className="footer">
                <div className="footer-content">
                    <div className="footer-brand">
                        <div className="logo">VAM<span>O</span></div>
                        <p className="footer-desc">
                            Travel itineraries created by people who have been there. Discover amazing destinations around the world.
                        </p>
                    </div>
                    <div className="footer-column">
                        <h4>Product</h4>
                        <Link href="/">For travelers</Link>
                        <Link href="/criadores">For creators</Link>
                    </div>
                    <div className="footer-column">
                        <h4>Support</h4>
                        <a href={`mailto:${SUPPORT_EMAIL}`}>Help Center</a>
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
