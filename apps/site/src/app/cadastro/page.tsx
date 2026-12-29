"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { register } from "../../lib/auth";
import VamoLogo from "../../components/VamoLogo";

export default function CadastroPage() {
    const router = useRouter();
    const [form, setForm] = useState({
        agencyName: "",
        cpf: "",
        phone: "",
        employeeName: "",
        email: "",
        password: "",
        confirmPassword: "",
    });
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((prev) => ({ ...prev, [field]: e.target.value }));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (form.password !== form.confirmPassword) {
            setError("Passwords don't match");
            return;
        }

        if (form.password.length < 6) {
            setError("Password must be at least 6 characters");
            return;
        }

        if (!acceptedTerms) {
            setError("Please accept the terms to create your account");
            return;
        }

        setLoading(true);

        try {
            await register({
                agencyName: form.agencyName,
                cpf: form.cpf.replace(/\D/g, ""),
                phone: form.phone || undefined,
                employeeName: form.employeeName,
                email: form.email,
                password: form.password,
                acceptTerms: acceptedTerms,
            });
            router.push("/perfil");
        } catch (err: any) {
            setError(err.message || "We couldn't create your account");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            {/* Left Side — Gradient Brand */}
            <div className="auth-side">
                <div className="auth-side-content">
                    <VamoLogo size={180} className="auth-side-logo-img" />
                    <h2>Become a Creator</h2>
                    <p>
                        Create your free account and start publishing travel itineraries on VAMO.
                    </p>
                    <div className="auth-side-features">
                        <div className="auth-side-feature">
                            <div className="auth-feature-icon">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                            </div>
                            <span>Free and quick sign-up</span>
                        </div>
                        <div className="auth-side-feature">
                            <div className="auth-feature-icon">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2" /><path d="M16 7V5a4 4 0 00-8 0v2" /></svg>
                            </div>
                            <span>Your data is protected</span>
                        </div>
                        <div className="auth-side-feature">
                            <div className="auth-feature-icon">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                            </div>
                            <span>Full itinerary editor</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Side — Form */}
            <div className="auth-form-side">
                <div className="auth-card">
                    <div className="auth-logo">
                        <Link href="/" className="logo" style={{ fontSize: 36 }}>
                            VAM<span>O</span>
                        </Link>
                    </div>
                    <h1 className="auth-title">Create Account</h1>
                    <p className="auth-subtitle">
                        Fill in your details to start creating itineraries
                    </p>

                    {error && (
                        <div className="auth-error">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
                            {error}
                        </div>
                    )}

                    <form className="auth-form" onSubmit={handleSubmit}>
                        <div className="form-section-label">Creator details</div>
                        <div className="form-group">
                            <label className="form-label">Profile name</label>
                            <input type="text" className="form-input" placeholder="Anna's Travels" value={form.agencyName} onChange={set("agencyName")} required />
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Tax ID (optional)</label>
                                <input type="text" className="form-input" placeholder="Optional" value={form.cpf} onChange={set("cpf")} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Phone (optional)</label>
                                <input type="text" className="form-input" placeholder="(555) 555-0100" value={form.phone} onChange={set("phone")} />
                            </div>
                        </div>

                        <div className="form-section-label" style={{ marginTop: 16 }}>Your sign-in</div>
                        <div className="form-group">
                            <label className="form-label">Your name</label>
                            <input type="text" className="form-input" placeholder="Anna Smith" value={form.employeeName} onChange={set("employeeName")} required />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Email</label>
                            <input type="email" className="form-input" placeholder="you@email.com" value={form.email} onChange={set("email")} required />
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Password</label>
                                <input type="password" className="form-input" placeholder="••••••••" value={form.password} onChange={set("password")} required />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Confirm password</label>
                                <input type="password" className="form-input" placeholder="••••••••" value={form.confirmPassword} onChange={set("confirmPassword")} required />
                            </div>
                        </div>

                        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, lineHeight: 1.5, margin: "8px 0 16px" }}>
                            <input
                                id="accept-terms"
                                type="checkbox"
                                checked={acceptedTerms}
                                onChange={(e) => setAcceptedTerms(e.target.checked)}
                                required
                                style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }}
                            />
                            <label htmlFor="accept-terms">
                                I agree to the <Link href="/termos" target="_blank">Terms of Use</Link>, <Link href="/privacidade" target="_blank">Privacy Policy</Link>, <Link href="/reembolsos" target="_blank">Refund Policy</Link> and <Link href="/termos-criadores" target="_blank">Creator Terms</Link>.
                            </label>
                        </div>

                        <button type="submit" className="auth-submit" disabled={loading}>
                            {loading ? "Creating account..." : "Create Free Account"}
                            {!loading && <span style={{ marginLeft: 8 }}>→</span>}
                        </button>
                    </form>

                    <div className="auth-divider">
                        <span>or</span>
                    </div>

                    <p className="auth-footer">
                        Already have an account? <Link href="/login">Sign in</Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
