import Link from "next/link";

interface HeroSectionProps {
    backgroundImage?: string;
}

export default function HeroSection({
    backgroundImage = "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=2073&auto=format&fit=crop" // Paris as default
}: HeroSectionProps) {
    return (
        <section
            className="hero-new"
            style={{ backgroundImage: `url(${backgroundImage})` }}
        >
            <div className="hero-overlay" />

            <div className="hero-content-new">
                {/* Header agora vem do GlobalHeader (Airbnb-style) composto pela page */}

                {/* Headlines */}
                <div className="hero-titles">
                    <h1 className="hero-headline">Where will your<br />next adventure be?</h1>
                    <div className="hero-tagline">Itineraries from people who lived them.</div>
                </div>

                {/* Description */}
                <p className="hero-description">
                    Detailed itineraries created by travelers<br />
                    who have been there.
                </p>

                {/* Other CTAs */}
                <div style={{ display: 'flex', gap: '16px', marginTop: '24px', flexWrap: 'wrap' }}>
                    <a href="#como-funciona" style={{
                        display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '16px 32px',
                        background: 'rgba(255, 255, 255, 0.15)', color: '#fff', fontWeight: 600,
                        borderRadius: '9999px', border: '1px solid rgba(255, 255, 255, 0.2)',
                        backdropFilter: 'blur(10px)', textDecoration: 'none', transition: 'all 0.3s'
                    }}>
                        How It Works →
                    </a>
                    <Link href="/criadores" style={{
                        display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '16px 32px',
                        background: 'rgba(255, 255, 255, 0.15)', color: '#fff', fontWeight: 600,
                        borderRadius: '9999px', border: '1px solid rgba(255, 255, 255, 0.2)',
                        backdropFilter: 'blur(10px)', textDecoration: 'none', transition: 'all 0.3s'
                    }}>
                        I'm a Creator →
                    </Link>
                </div>
            </div>
        </section>
    );
}
