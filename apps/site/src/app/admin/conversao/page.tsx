"use client";

import React, { useState, useEffect } from "react";
import { BASE_CURRENCY, BASE_CURRENCY_SYMBOL } from "@vamo/shared/itinerary";
import { useDollarRate, CURRENCY_RATES_KEY, CurrencyRates, DEFAULT_RATES } from "../../../hooks/useDollarRate";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333/api";

const CURRENCY_INFO: Record<string, { name: string; emoji: string }> = {
    AED: { name: "UAE Dirham", emoji: "🇦🇪" },
    ARS: { name: "Argentine Peso", emoji: "🇦🇷" },
    AUD: { name: "Australian Dollar", emoji: "🇦🇺" },
    BOB: { name: "Boliviano", emoji: "🇧🇴" },
    BRL: { name: "Brazilian Real", emoji: "🇧🇷" },
    CAD: { name: "Canadian Dollar", emoji: "🇨🇦" },
    CHF: { name: "Swiss Franc", emoji: "🇨🇭" },
    CLP: { name: "Chilean Peso", emoji: "🇨🇱" },
    CNY: { name: "Chinese Yuan", emoji: "🇨🇳" },
    COP: { name: "Colombian Peso", emoji: "🇨🇴" },
    CRC: { name: "Costa Rican Colón", emoji: "🇨🇷" },
    CUP: { name: "Cuban Peso", emoji: "🇨🇺" },
    DOP: { name: "Dominican Peso", emoji: "🇩🇴" },
    EGP: { name: "Egyptian Pound", emoji: "🇪🇬" },
    EUR: { name: "Euro", emoji: "🇪🇺" },
    GBP: { name: "British Pound", emoji: "🇬🇧" },
    GTQ: { name: "Guatemalan Quetzal", emoji: "🇬🇹" },
    IDR: { name: "Indonesian Rupiah", emoji: "🇮🇩" },
    INR: { name: "Indian Rupee", emoji: "🇮🇳" },
    JPY: { name: "Japanese Yen", emoji: "🇯🇵" },
    KES: { name: "Kenyan Shilling", emoji: "🇰🇪" },
    MAD: { name: "Moroccan Dirham", emoji: "🇲🇦" },
    MXN: { name: "Mexican Peso", emoji: "🇲🇽" },
    MYR: { name: "Malaysian Ringgit", emoji: "🇲🇾" },
    NOK: { name: "Norwegian Krone", emoji: "🇳🇴" },
    NZD: { name: "New Zealand Dollar", emoji: "🇳🇿" },
    PEN: { name: "Peruvian Sol", emoji: "🇵🇪" },
    PHP: { name: "Philippine Peso", emoji: "🇵🇭" },
    PYG: { name: "Paraguayan Guaraní", emoji: "🇵🇾" },
    SGD: { name: "Singapore Dollar", emoji: "🇸🇬" },
    THB: { name: "Thai Baht", emoji: "🇹🇭" },
    TRY: { name: "Turkish Lira", emoji: "🇹🇷" },
    USD: { name: "US Dollar", emoji: "🇺🇸" },
    UYU: { name: "Uruguayan Peso", emoji: "🇺🇾" },
    VND: { name: "Vietnamese Dong", emoji: "🇻🇳" },
    ZAR: { name: "South African Rand", emoji: "🇿🇦" },
};

/** Texto curto: de onde vieram as taxas em uso e quando. */
function describeRatesMeta(meta: { source: string; fetchedAt: string | null } | null): string {
    if (!meta) return "";
    const when = meta.fetchedAt
        ? new Date(meta.fetchedAt).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" })
        : null;
    if (meta.source.startsWith("api:")) return `Last updated: ${when}.`;
    if (meta.source === "admin") return `Last change: manual, on ${when}.`;
    return "Today's rates are unavailable. Using system defaults.";
}

// Obter as chaves em ordem alfabética
const CURRENCY_KEYS = Object.keys(CURRENCY_INFO).sort();

export default function ConversaoMoedasPage() {
    const { rates, meta } = useDollarRate();
    const [refreshing, setRefreshing] = useState(false);
    const [draftRates, setDraftRates] = useState<Record<string, string>>({});
    const [hasChanges, setHasChanges] = useState(false);
    const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

    // Initialize drafts from global rates
    useEffect(() => {
        const init: Record<string, string> = {};
        CURRENCY_KEYS.forEach(code => {
            const val = rates[code] !== undefined ? rates[code] : DEFAULT_RATES[code];
            init[code] = val.toString().replace(".", ",");
        });
        setDraftRates(init);
        setHasChanges(false);
    }, [rates]);

    const handleInputChange = (code: string, val: string) => {
        // Allow numbers and comma
        if (/^[0-9,]*$/.test(val)) {
            setDraftRates(prev => ({ ...prev, [code]: val }));
            setHasChanges(true);
        }
    };

    const handleSaveSingle = (code: string) => {
        saveChanges([code]);
    };

    const handleSaveAll = () => {
        saveChanges(CURRENCY_KEYS);
    };

    const saveChanges = async (keysToSave: string[]) => {
        const newRates: CurrencyRates = { ...rates };
        let hasError = false;

        keysToSave.forEach(code => {
            const num = parseFloat(draftRates[code].replace(",", "."));
            if (isNaN(num) || num <= 0) {
                hasError = true;
            } else {
                newRates[code] = num;
            }
        });

        if (hasError) {
            setToast({ msg: "Invalid values found. Check the fields.", type: "error" });
            return;
        }

        // Persiste primeiro no backend, fonte compartilhada com o mobile.
        try {
            const token = localStorage.getItem("adminToken");
            if (!token) throw new Error("Administrator session expired.");
            const response = await fetch(`${API}/rates`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ rates: newRates }),
            });
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.error || "Unable to sync exchange rates.");
            }
        } catch (err) {
            console.warn("[conversao] Não foi possível sincronizar taxas com o backend:", err);
            setToast({
                msg: err instanceof Error ? err.message : "Unable to sync exchange rates.",
                type: "error",
            });
            return;
        }

        // Atualiza o cache do site somente depois da confirmação do backend.
        localStorage.setItem(CURRENCY_RATES_KEY, JSON.stringify(newRates));
        window.dispatchEvent(new CustomEvent("currencyRatesUpdated", {
            detail: { rates: newRates, meta: { source: "admin", fetchedAt: new Date().toISOString() } },
        }));

        setHasChanges(false);
        setToast({ msg: "Exchange rates updated!", type: "success" });
    };

    // Busca a cotação do dia agora (o servidor já faz isso sozinho 1x por dia).
    const handleRefreshNow = async () => {
        setRefreshing(true);
        try {
            const token = localStorage.getItem("adminToken");
            if (!token) throw new Error("Administrator session expired.");
            const response = await fetch(`${API}/rates/refresh`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
            });
            const body = await response.json().catch(() => null);
            if (!response.ok || !body?.rates) throw new Error("Unable to fetch exchange rates. Previous rates remain in effect.");
            localStorage.setItem(CURRENCY_RATES_KEY, JSON.stringify(body.rates));
            window.dispatchEvent(new CustomEvent("currencyRatesUpdated", {
                detail: { rates: body.rates, meta: { source: body.source, fetchedAt: body.fetchedAt } },
            }));
            setToast({ msg: `Daily rates applied (${body.updated} currencies).`, type: "success" });
        } catch (err) {
            setToast({ msg: err instanceof Error ? err.message : "Unable to fetch exchange rates.", type: "error" });
        } finally {
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(null), 3000);
        return () => clearTimeout(t);
    }, [toast]);

    return (
        <div className="dash-container">
            <header className="dash-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                <div>
                    <h1 className="dash-title">Exchange Rates</h1>
                    <p className="dash-subtitle">Manage exchange rates (to {BASE_CURRENCY}) used throughout the system.</p>
                </div>
                {hasChanges && (
                    <button 
                        onClick={handleSaveAll}
                        style={{
                            background: "#16A34A", color: "#fff", border: "none", borderRadius: "10px",
                            padding: "10px 20px", fontSize: "14px", fontWeight: "700", cursor: "pointer",
                            boxShadow: "0 2px 8px rgba(22,163,74,0.3)",
                            transition: "transform 0.1s"
                        }}
                        onMouseDown={e => e.currentTarget.style.transform = "scale(0.97)"}
                        onMouseUp={e => e.currentTarget.style.transform = "scale(1)"}
                    >
                        Save All Changes
                    </button>
                )}
            </header>

            <div style={{
                marginBottom: 20, padding: "14px 18px", borderRadius: 12, background: "#F0FDFA",
                border: "1px solid #99F6E4", display: "flex", gap: 16, alignItems: "center",
                justifyContent: "space-between", flexWrap: "wrap", fontSize: 14, color: "#134E4A",
            }}>
                <div>
                    <strong>Automatic update:</strong> the system fetches rates once a day (source: ExchangeRate-API, with fallback). {describeRatesMeta(meta)}
                    <div style={{ fontSize: 12, color: "#0F766E", marginTop: 4 }}>
                        Manual adjustments last until the next automatic update (about 24 hours).
                    </div>
                </div>
                <button
                    onClick={handleRefreshNow}
                    disabled={refreshing}
                    style={{
                        background: "#0F766E", color: "#fff", border: "none", borderRadius: 10,
                        padding: "9px 16px", fontSize: 13, fontWeight: 700, cursor: refreshing ? "wait" : "pointer",
                        opacity: refreshing ? 0.7 : 1,
                    }}
                >
                    {refreshing ? "Fetching…" : "Update now"}
                </button>
            </div>

            {toast && (
                <div style={{
                    marginBottom: 20, padding: 14, borderRadius: 10,
                    background: toast.type === "success" ? "#DCFCE7" : "#FEE2E2",
                    color: toast.type === "success" ? "#166534" : "#991B1B",
                    fontWeight: 600, fontSize: 14
                }}>
                    {toast.msg}
                </div>
            )}

            <div style={{ background: "#fff", borderRadius: "18px", border: "1px solid rgba(226,232,240,0.7)", overflow: "hidden" }}>
                <div style={{ display: "grid", gridTemplateColumns: "80px 100px 1fr 150px 120px", gap: 16, padding: "16px 24px", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", fontSize: 13, fontWeight: 700, color: "#475569" }}>
                    <div>Flag</div>
                    <div>Code</div>
                    <div>Currency Name</div>
                    <div>Rate ({BASE_CURRENCY_SYMBOL})</div>
                    <div style={{ textAlign: "right" }}>Actions</div>
                </div>

                {CURRENCY_KEYS.map(code => {
                    const info = CURRENCY_INFO[code];
                    const currentGlobalVal = (rates[code] || DEFAULT_RATES[code]).toString().replace(".", ",");
                    const isEdited = draftRates[code] !== currentGlobalVal;

                    return (
                        <div key={code} style={{ 
                            display: "grid", gridTemplateColumns: "80px 100px 1fr 150px 120px", gap: 16, 
                            padding: "16px 24px", borderBottom: "1px solid #F0F2F5", alignItems: "center",
                            background: isEdited ? "rgba(245,158,11,0.03)" : "#fff",
                            transition: "background 0.3s"
                        }}>
                            <div style={{ fontSize: 24 }}>{info.emoji}</div>
                            <div style={{ fontWeight: 700, color: "#1E293B", fontSize: 16 }}>{code}</div>
                            <div style={{ color: "#64748B", fontSize: 15, fontWeight: 500 }}>{info.name}</div>
                            
                            <div style={{ position: "relative" }}>
                                <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94A3B8", fontSize: 14 }}>{BASE_CURRENCY_SYMBOL}</span>
                                <input 
                                    type="text" 
                                    value={draftRates[code] || ""}
                                    onChange={e => handleInputChange(code, e.target.value)}
                                    style={{
                                        width: "100%", padding: "8px 12px 8px 36px", borderRadius: 8,
                                        border: isEdited ? "1px solid #F59E0B" : "1px solid #E2E8F0",
                                        background: isEdited ? "#FFFBEB" : "#F8FAFC",
                                        outline: "none", fontSize: 15, fontWeight: 600, color: "#1E293B",
                                        transition: "all 0.2s"
                                    }}
                                />
                            </div>

                            <div style={{ textAlign: "right" }}>
                                <button 
                                    onClick={() => handleSaveSingle(code)}
                                    disabled={!isEdited}
                                    style={{
                                        background: isEdited ? "#2563EB" : "#E2E8F0",
                                        color: isEdited ? "#fff" : "#94A3B8",
                                        border: "none", borderRadius: 8, padding: "8px 16px",
                                        fontSize: 13, fontWeight: 700, cursor: isEdited ? "pointer" : "not-allowed",
                                        transition: "all 0.2s"
                                    }}
                                >
                                    Save
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
            
            <div style={{ marginTop: 24, fontSize: 13, color: "#64748B", display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ fontSize: 16 }}>💡</span>
                <span>The rates represent the value of <strong>1 unit of foreign currency</strong> in the market's base currency ({BASE_CURRENCY}). All cost totals are calculated in this currency.</span>
            </div>
        </div>
    );
}
