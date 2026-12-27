"use client";
import { useState, useEffect, useRef, use, useCallback } from "react";
import Link from "next/link";
import { getPackageById, createPackage, updatePackage } from "@/lib/api";
import { getSession, isAgencySession } from "@/lib/auth";
import TimeInput from "@/components/TimeInput";
import { BASE_CURRENCY_SYMBOL, BASE_LOCALE } from "@vamo/shared/itinerary";

/* ═══════════════════════════════════════════════════
   CONSTANTS & TYPES
   ═══════════════════════════════════════════════════ */

type SectionKey = "destination" | "duration" | "style" | "categories" | "price" | "inclusions" | "itinerary" | "departures";

interface SectionDef { key: SectionKey; icon: string; title: string; }

const SECTIONS: SectionDef[] = [
    { key: "destination", icon: "1", title: "Destination" },
    { key: "duration", icon: "2", title: "Duration" },
    { key: "style", icon: "3", title: "Travel Style" },
    { key: "categories", icon: "4", title: "Categories" },
    { key: "price", icon: "5", title: "Price" },
    { key: "inclusions", icon: "6", title: "Inclusions and Experience" },
    { key: "itinerary", icon: "7", title: "Day-by-day Itinerary" },
    { key: "departures", icon: "8", title: "Departures and Availability" },
];

const COUNTRY_LABELS: Record<string, string> = {
    "África do Sul": "South Africa",
    "Suécia": "Sweden",
    "Croácia": "Croatia",
    "Moçambique": "Mozambique",
    "México": "Mexico",
    "Índia": "India",
    "França": "France",
    "Filipinas": "Philippines",
    "Grécia": "Greece",
    "Bolívia": "Bolivia",
    "República Tcheca": "Czech Republic",
    "Sérvia": "Serbia",
    "Japão": "Japan",
    "Quênia": "Kenya",
    "Tanzânia": "Tanzania",
    "Maldivas": "Maldives",
    "Indonésia": "Indonesia",
    "Etiópia": "Ethiopia",
    "Vietnã": "Vietnam",
    "Marrocos": "Morocco",
    "Egito": "Egypt",
    "Romênia": "Romania",
    "Noruega": "Norway",
    "Reino Unido": "United Kingdom",
    "Turquia": "Turkey",
    "Singapura": "Singapore",
    "Suíça": "Switzerland",
    "Equador": "Ecuador",
    "Tailândia": "Thailand",
    "Brasil": "Brazil",
    "Panamá": "Panama",
    "Alemanha": "Germany",
    "Malásia": "Malaysia",
    "República Dominicana": "Dominican Republic",
    "Itália": "Italy",
    "Austrália": "Australia",
    "Estados Unidos": "United States",
    "Holanda": "Netherlands",
    "Finlândia": "Finland",
    "Nigéria": "Nigeria",
    "Áustria": "Austria",
    "Bélgica": "Belgium",
    "Espanha": "Spain",
    "Camboja": "Cambodia",
    "Emirados Árabes": "United Arab Emirates",
    "Polônia": "Poland",
    "Namíbia": "Namibia",
    "Nova Zelândia": "New Zealand",
    "Hungria": "Hungary",
    "Islândia": "Iceland",
    "Irlanda": "Ireland",
    "Colômbia": "Colombia",
    "Dinamarca": "Denmark",
    "Jordânia": "Jordan",
    "Canadá": "Canada",
    "Coreia do Sul": "South Korea",
    "Uruguai": "Uruguay",
    "Paraguai": "Paraguay"
};
const CONTINENT_LABELS: Record<string, string> = { "América do Sul": "South America", "América do Norte": "North America", "América Central": "Central America", Europa: "Europe", "Ásia": "Asia", "África": "Africa" };
const COUNTRIES = [
    "Brasil", "Argentina", "Chile", "Colômbia", "Peru", "Uruguai", "Paraguai", "Bolívia",
    "Equador", "Venezuela", "Estados Unidos", "Canadá", "México", "Cuba", "Jamaica",
    "Costa Rica", "Panamá", "República Dominicana", "França", "Itália", "Espanha",
    "Portugal", "Alemanha", "Reino Unido", "Holanda", "Bélgica", "Suíça", "Áustria",
    "Grécia", "Turquia", "Croácia", "República Tcheca", "Polônia", "Hungria", "Irlanda",
    "Suécia", "Noruega", "Dinamarca", "Finlândia", "Islândia", "Romênia", "Sérvia",
    "Montenegro", "Japão", "China", "Tailândia", "Índia", "Indonésia", "Coreia do Sul",
    "Vietnã", "Malásia", "Singapura", "Filipinas", "Sri Lanka", "Nepal", "Camboja",
    "Maldivas", "Emirados Árabes", "Israel", "Jordânia", "Egito", "África do Sul",
    "Marrocos", "Quênia", "Tanzânia", "Namíbia", "Austrália", "Nova Zelândia", "Fiji",
    "Guatemala", "Honduras", "Etiópia", "Moçambique", "Nigéria",
].sort();

const CONTINENT_MAP: Record<string, string> = {
    'Brasil': 'América do Sul', 'Argentina': 'América do Sul', 'Chile': 'América do Sul', 'Colômbia': 'América do Sul',
    'Peru': 'América do Sul', 'Uruguai': 'América do Sul', 'Paraguai': 'América do Sul', 'Bolívia': 'América do Sul',
    'Equador': 'América do Sul', 'Venezuela': 'América do Sul',
    'Estados Unidos': 'América do Norte', 'Canadá': 'América do Norte', 'México': 'América do Norte',
    'Cuba': 'América Central', 'Jamaica': 'América Central', 'Costa Rica': 'América Central', 'Panamá': 'América Central',
    'República Dominicana': 'América Central', 'Guatemala': 'América Central', 'Honduras': 'América Central',
    'França': 'Europa', 'Itália': 'Europa', 'Espanha': 'Europa', 'Portugal': 'Europa', 'Alemanha': 'Europa',
    'Reino Unido': 'Europa', 'Holanda': 'Europa', 'Bélgica': 'Europa', 'Suíça': 'Europa', 'Áustria': 'Europa',
    'Grécia': 'Europa', 'Turquia': 'Europa', 'Croácia': 'Europa', 'República Tcheca': 'Europa', 'Polônia': 'Europa',
    'Hungria': 'Europa', 'Irlanda': 'Europa', 'Suécia': 'Europa', 'Noruega': 'Europa', 'Dinamarca': 'Europa',
    'Finlândia': 'Europa', 'Islândia': 'Europa', 'Romênia': 'Europa', 'Sérvia': 'Europa', 'Montenegro': 'Europa',
    'Japão': 'Ásia', 'China': 'Ásia', 'Tailândia': 'Ásia', 'Índia': 'Ásia', 'Indonésia': 'Ásia',
    'Coreia do Sul': 'Ásia', 'Vietnã': 'Ásia', 'Malásia': 'Ásia', 'Singapura': 'Ásia', 'Filipinas': 'Ásia',
    'Sri Lanka': 'Ásia', 'Nepal': 'Ásia', 'Camboja': 'Ásia', 'Maldivas': 'Ásia', 'Emirados Árabes': 'Ásia',
    'Israel': 'Ásia', 'Jordânia': 'Ásia',
    'Egito': 'África', 'África do Sul': 'África', 'Marrocos': 'África', 'Quênia': 'África', 'Tanzânia': 'África',
    'Namíbia': 'África', 'Etiópia': 'África', 'Moçambique': 'África', 'Nigéria': 'África',
    'Austrália': 'Oceania', 'Nova Zelândia': 'Oceania', 'Fiji': 'Oceania',
};

const TRAVEL_STYLES = [
    { key: "luxo", label: "Luxury" },
    { key: "economico", label: "Budget" },
    { key: "mochilao", label: "Backpacking" },
    { key: "familia", label: "Family" },
    { key: "romantico", label: "Romantic" },
    { key: "aventura", label: "Adventure" },
];

const CATEGORY_OPTIONS = [
    { key: "cultura", label: "Culture" },
    { key: "gastronomia", label: "Food and Dining" },
    { key: "natureza", label: "Nature" },
    { key: "esportes", label: "Sports" },
    { key: "cruzeiros", label: "Cruises" },
    { key: "eurotrip", label: "Eurotrip" },
    { key: "relax", label: "Relax" },
    { key: "familia", label: "Family" },
    { key: "aventura", label: "Adventure" },
];

const CURRENCIES = ["USD ($)", "AUD (A$)", "BRL (R$)", "EUR (€)", "GBP (£)"];

function getDurationLabel(days: number): string {
    if (days <= 3) return "Weekend";
    if (days <= 6) return "Short trip";
    if (days === 7) return "7 days";
    if (days <= 14) return "8–14 days";
    if (days === 15) return "15 days";
    if (days <= 20) return "16–20 days";
    return "20+ days";
}

/* ═══════════════════════════════════════════════════
   QUALITY SCORE CALCULATOR
   ═══════════════════════════════════════════════════ */

function calcQualityScore(form: any): number {
    let s = 0;
    const c = (v: any, p: number) => { if (v && (typeof v !== "string" || v.trim())) s += p; };
    const a = (v: any[], p: number) => { if (v && v.length > 0) s += p; };
    c(form.title, 8); c(form.destination, 8); c(form.country, 8); c(form.description, 8);
    c(form.duration, 5); c(form.priceMin, 10);
    a(form.categories, 8); a(form.travelStyles, 8);
    a(form.highlights, 5); a(form.includes, 5); a(form.includedItems, 5);
    a(form.perfectFor, 3); a(form.notRecommendedFor, 3);
    c(form.fullDescription, 4); c(form.cancellationPolicy, 3);
    c(form.airport, 2); c(form.whatsappOfficial, 2); c(form.emotionalIntro, 3);
    return Math.min(s, 100);
}

/* ═══════════════════════════════════════════════════
   INITIAL STATE
   ═══════════════════════════════════════════════════ */

const EMPTY_FORM = {
    agencyId: "",
    title: "",
    destination: "",
    country: "",
    continent: "",
    airport: "",
    multiDestination: false,
    additionalCities: [] as string[],
    duration: 7,
    nights: 6,
    travelStyles: [] as string[],
    categories: [] as string[],
    description: "",
    fullDescription: "",
    emotionalIntro: "",
    priceMin: 0,
    priceMax: 0,
    promoPrice: null as number | null,
    currency: "USD ($)",
    installments: 12,
    cancellationPolicy: "",
    hasFreeCancellation: false,
    isAllInclusive: false,
    featured: false,
    includes: [] as string[],
    includedItems: [] as string[],
    highlights: [] as string[],
    perfectFor: [] as string[],
    notRecommendedFor: [] as string[],
    importantInfo: [] as string[],
    routeDetails: null as any,
    status: "ACTIVE",
};

/* ═══════════════════════════════════════════════════
   COMPONENT
   ═══════════════════════════════════════════════════ */

export default function PackageEditorPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const isNew = id === "new";

    const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const [openSections, setOpenSections] = useState<Set<SectionKey>>(new Set(["destination"]));
    const [activeSection, setActiveSection] = useState<SectionKey>("destination");
    const [loading, setLoading] = useState(!isNew);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
    const [form, setForm] = useState({ ...EMPTY_FORM });
    const [validationErrors, setValidationErrors] = useState<string[]>([]);
    const [cityInput, setCityInput] = useState("");
    const [newInclude, setNewInclude] = useState("");
    const [newHighlight, setNewHighlight] = useState("");
    const [newPerfectFor, setNewPerfectFor] = useState("");
    const [newNotFor, setNewNotFor] = useState("");
    const [newImportant, setNewImportant] = useState("");
    // Day-by-day itinerary state
    interface PkgActivity { time: string; title: string; location: string; description: string; tips: string; duration: string; }
    interface PkgDay { title: string; summary: string; description: string; activities: PkgActivity[]; }
    const [pkgDays, setPkgDays] = useState<PkgDay[]>([]);
    const addPkgDay = () => setPkgDays(d => [...d, { title: `Dia ${d.length + 1}`, summary: "", description: "", activities: [] }]);
    const removePkgDay = (i: number) => setPkgDays(d => d.filter((_, idx) => idx !== i));
    const updatePkgDay = (i: number, f: string, v: any) => setPkgDays(d => { const u = [...d]; (u[i] as any)[f] = v; return u; });
    const addPkgActivity = (di: number) => setPkgDays(d => { const u = [...d]; u[di].activities = [...u[di].activities, { time: "", title: "", location: "", description: "", tips: "", duration: "" }]; return u; });
    const updatePkgActivity = (di: number, ai: number, f: string, v: any) => setPkgDays(d => { const u = [...d]; (u[di].activities[ai] as any)[f] = v; return u; });
    const removePkgActivity = (di: number, ai: number) => setPkgDays(d => { const u = [...d]; u[di].activities.splice(ai, 1); return [...u]; });

    // ─── Departures state ───
    interface Departure { id?: string; startDate: string; price: number; capacityTotal: number; capacityVamo: number; capacityVamoAvailable: number; minPeople: number | null; status: string; editing: boolean; }
    const [departures, setDepartures] = useState<Departure[]>([]);
    const EMPTY_DEPARTURE: Departure = { startDate: "", price: 0, capacityTotal: 20, capacityVamo: 10, capacityVamoAvailable: 10, minPeople: null, status: "ABERTA", editing: true };
    const addDeparture = () => setDepartures(d => [...d, { ...EMPTY_DEPARTURE }]);
    const updateDeparture = (i: number, f: string, v: any) => setDepartures(d => { const u = [...d]; (u[i] as any)[f] = v; return u; });
    const removeDeparture = (i: number) => setDepartures(d => d.filter((_, idx) => idx !== i));
    const duplicateDeparture = (i: number) => setDepartures(d => {
        const orig = d[i];
        return [...d, { ...orig, id: undefined, startDate: "", capacityVamoAvailable: orig.capacityVamo, status: "ABERTA", editing: true }];
    });
    const toggleDepartureEdit = (i: number) => setDepartures(d => {
        const u = [...d]; u[i].editing = !u[i].editing; return u;
    });

    // ─── Auto-save timer ───
    const autoSaveRef = useRef<NodeJS.Timeout | null>(null);

    const showToast = (msg: string, type: "success" | "error") => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };

    // ─── Load session agencyId ───
    useEffect(() => {
        (async () => {
            try {
                const raw = await getSession();
                const session = isAgencySession(raw) ? raw : null;
                if (session?.agency?.id) {
                    setForm(f => ({ ...f, agencyId: session.agency.id }));
                }
            } catch { /* silent */ }
        })();
    }, []);

    // ─── Load data ───
    useEffect(() => {
        if (isNew) return;
        (async () => {
            try {
                const data = await getPackageById(id);
                setForm(prev => ({
                    ...prev,
                    ...data,
                    priceMin: data.price?.min ?? data.priceMin ?? 0,
                    priceMax: data.price?.max ?? data.priceMax ?? 0,
                    travelStyles: data.travelStyles || [],
                    categories: data.categories || [],
                    additionalCities: data.additionalCities || [],
                    includes: data.includes || [],
                    includedItems: data.includedItems || [],
                    highlights: data.highlights || [],
                    perfectFor: data.perfectFor || [],
                    notRecommendedFor: data.notRecommendedFor || [],
                    importantInfo: data.importantInfo || [],
                }));
            } catch (err) {
                showToast("Unable to load package", "error");
            } finally {
                setLoading(false);
            }
        })();
    }, [id, isNew]);

    // ─── Auto country → continent ───
    useEffect(() => {
        if (form.country) {
            const cont = CONTINENT_MAP[form.country] || "";
            if (cont !== form.continent) setForm(f => ({ ...f, continent: cont }));
        }
    }, [form.country, form.continent]);

    // ─── Auto duration → nights ───
    useEffect(() => {
        const n = form.duration > 0 ? form.duration - 1 : 0;
        if (n !== form.nights) setForm(f => ({ ...f, nights: n }));
    }, [form.duration, form.nights]);

    // ─── Auto-save draft every 30s ───
    useEffect(() => {
        if (isNew) return;
        autoSaveRef.current = setInterval(async () => {
            try {
                await updatePackage(id, form);
            } catch { /* silent */ }
        }, 30000);
        return () => { if (autoSaveRef.current) clearInterval(autoSaveRef.current); };
    }, [id, isNew, form]);

    // ─── Validation ───
    const validate = useCallback((): string[] => {
        const errs: string[] = [];
        if (!form.title.trim()) errs.push("Title is required");
        if (!form.destination.trim()) errs.push("Destination city is required");
        if (!form.country) errs.push("Country is required");
        if (form.duration < 1) errs.push("Duration must be at least 1 day");
        if (form.travelStyles.length === 0) errs.push("Select at least 1 travel style");
        if (form.travelStyles.length > 3) errs.push("Maximum of 3 travel styles");
        if (form.categories.length < 1) errs.push("Select at least 1 category");
        if (form.categories.length > 5) errs.push("Maximum of 5 categories");
        if (!form.priceMin && form.priceMin !== 0) errs.push("Base price is required");
        if (!form.description.trim()) errs.push("Short description is required");
        return errs;
    }, [form]);

    // ─── Save ───
    const handleSave = async () => {
        const errs = validate();
        setValidationErrors(errs);
        if (errs.length > 0) {
            showToast(`${errs.length} required field(s) missing`, "error");
            return;
        }
        setSaving(true);
        try {
            const payload = { ...form, qualityScore: calcQualityScore(form) };
            if (isNew) {
                await createPackage(payload);
                showToast("Package created!", "success");
            } else {
                await updatePackage(id, payload);
                showToast("Changes saved!", "success");
            }
        } catch (err: any) {
            showToast(err?.message || "Unable to save", "error");
        } finally {
            setSaving(false);
        }
    };

    // ─── Section helpers ───
    const toggleSection = (key: SectionKey) => {
        setOpenSections(prev => {
            const s = new Set(prev);
            s.has(key) ? s.delete(key) : s.add(key);
            return s;
        });
    };

    const scrollToSection = (key: SectionKey) => {
        setActiveSection(key);
        if (!openSections.has(key)) setOpenSections(prev => new Set(prev).add(key));
        sectionRefs.current[key]?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    // ─── Section completion ───
    const isSectionComplete = (key: SectionKey): boolean => {
        switch (key) {
            case "destination": return !!(form.country && form.destination);
            case "duration": return form.duration >= 1;
            case "style": return form.travelStyles.length >= 1 && form.travelStyles.length <= 3;
            case "categories": return form.categories.length >= 1 && form.categories.length <= 5;
            case "price": return !!(form.priceMin || form.priceMin === 0) && !!form.description;
            case "inclusions": return form.includedItems.length > 0 || form.includes.length > 0;
            case "itinerary": return pkgDays.length > 0;
            case "departures": return departures.length > 0 && departures.some(d => !!d.startDate && d.price > 0);
            default: return false;
        }
    };

    // ─── Multi-select chip handler ───
    const toggleChip = (arr: string[], val: string, max: number, field: string) => {
        setForm(f => {
            const current = [...(f as any)[field]];
            if (current.includes(val)) {
                return { ...f, [field]: current.filter((v: string) => v !== val) };
            }
            if (current.length >= max) return f;
            return { ...f, [field]: [...current, val] };
        });
    };

    // ─── Tag add/remove helpers ───
    const addTag = (field: string, val: string, setter: (v: string) => void) => {
        if (!val.trim()) return;
        setForm(f => ({ ...f, [field]: [...(f as any)[field], val.trim()] }));
        setter("");
    };

    const removeTag = (field: string, idx: number) => {
        setForm(f => ({ ...f, [field]: (f as any)[field].filter((_: any, i: number) => i !== idx) }));
    };

    // ─── Quality score ───
    const qualityScore = calcQualityScore(form);
    const qualityColor = qualityScore >= 80 ? "var(--success)" : qualityScore >= 50 ? "var(--warning)" : "var(--error)";

    // ─── Loading skeleton ───
    if (loading) {
        return (
            <div className="editor-container">
                <div className="editor-skeleton">
                    <div className="skeleton-bar" style={{ width: "60%", height: 32 }} />
                    <div className="skeleton-bar" style={{ width: "100%", height: 200, marginTop: 16 }} />
                    <div className="skeleton-bar" style={{ width: "100%", height: 200, marginTop: 16 }} />
                </div>
            </div>
        );
    }

    return (
        <div className="editor-container">
            {/* ─── Toast ─── */}
            {toast && (
                <div className={`editor-toast ${toast.type}`}>
                    <span>{toast.type === "success" ? "" : ""}</span>
                    {toast.msg}
                </div>
            )}

            {/* ─── Validation Errors ─── */}
            {validationErrors.length > 0 && (
                <div className="pkg-validation-alert">
                    <strong>Required fields missing:</strong>
                    <ul>{validationErrors.map((e, i) => <li key={i}>{e}</li>)}</ul>
                </div>
            )}

            {/* ─── Header ─── */}
            <div className="editor-header">
                <div className="editor-header-left">
                    <Link href="/dashboard/pacotes" className="editor-back">← Back</Link>
                    <h1 className="editor-title">{form.title || "New Package"}</h1>
                </div>
                <div className="editor-header-right">
                    {/* Quality Score */}
                    <div className="pkg-quality-badge" style={{ borderColor: qualityColor }}>
                        <div className="pkg-quality-fill" style={{ width: `${qualityScore}%`, background: qualityColor }} />
                        <span className="pkg-quality-label">{qualityScore}%</span>
                    </div>
                    <button className="editor-save-btn" onClick={handleSave} disabled={saving}>
                        {saving ? "Saving..." : "Publish Package"}
                    </button>
                </div>
            </div>

            {/* ─── Layout ─── */}
            <div className="editor-layout">
                {/* ─── Sidebar ─── */}
                <nav className="editor-sidebar editor-nav">
                    {SECTIONS.map(s => (
                        <button
                            key={s.key}
                            className={`editor-nav-item ${activeSection === s.key ? "active" : ""}`}
                            onClick={() => scrollToSection(s.key)}
                        >
                            <span className="editor-nav-icon">{s.icon}</span>
                            <span className="editor-nav-label">{s.title}</span>
                            <span className={`editor-nav-dot ${isSectionComplete(s.key) ? "complete" : ""}`} />
                        </button>
                    ))}
                </nav>

                {/* ─── Main ─── */}
                <div className="editor-main">

                    {/* ═══ BLOCO 1 — DESTINO ═══ */}
                    <div ref={el => { sectionRefs.current.destination = el; }} className={`editor-section ${openSections.has("destination") ? "open" : ""}`}>
                        <button className="editor-section-header" onClick={() => toggleSection("destination")}>
                            <span className="editor-section-icon">1</span>
                            <h2>Destination</h2>
                            <span className={`editor-section-badge ${isSectionComplete("destination") ? "complete" : "incomplete"}`}>
                                {isSectionComplete("destination") ? "Complete" : "Pending"}
                            </span>
                            <span className="editor-section-arrow">{openSections.has("destination") ? "▲" : "▼"}</span>
                        </button>
                        {openSections.has("destination") && (
                            <div className="editor-section-body">
                                <div className="editor-field">
                                    <label>Package Title *</label>
                                    <input
                                        type="text"
                                        value={form.title}
                                        onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                                        placeholder="E.g., Romantic Paris & Loire Valley"
                                        className="editor-input"
                                    />
                                </div>
                                <div className="editor-row">
                                    <div className="editor-field" style={{ flex: 2 }}>
                                        <label>Country *</label>
                                        <select
                                            value={form.country}
                                            onChange={e => setForm(f => ({ ...f, country: e.target.value }))}
                                            className="editor-select"
                                        >
                                            <option value="">Select country</option>
                                            {COUNTRIES.map(c => <option key={c} value={c}>{COUNTRY_LABELS[c] || c}</option>)}
                                        </select>
                                    </div>
                                    <div className="editor-field" style={{ flex: 1 }}>
                                        <label>Continent</label>
                                        <input type="text" value={CONTINENT_LABELS[form.continent] || form.continent} readOnly className="editor-input readonly" />
                                    </div>
                                </div>
                                <div className="editor-row">
                                    <div className="editor-field" style={{ flex: 2 }}>
                                        <label>Main City *</label>
                                        <input
                                            type="text"
                                            value={form.destination}
                                            onChange={e => setForm(f => ({ ...f, destination: e.target.value }))}
                                            placeholder="E.g., Paris, Rome, São Paulo..."
                                            className="editor-input"
                                        />
                                    </div>
                                    <div className="editor-field" style={{ flex: 1 }}>
                                        <label>Main Airport</label>
                                        <input
                                            type="text"
                                            value={form.airport}
                                            onChange={e => setForm(f => ({ ...f, airport: e.target.value }))}
                                            placeholder="E.g., CDG, GRU"
                                            className="editor-input"
                                        />
                                    </div>
                                </div>

                                <div className="editor-row">
                                    <div className="editor-field">
                                        <label className="editor-toggle">
                                            <input
                                                type="checkbox"
                                                checked={form.multiDestination}
                                                onChange={e => setForm(f => ({ ...f, multiDestination: e.target.checked }))}
                                            />
                                            <span className="editor-toggle-track"></span>
                                            <span className="editor-toggle-thumb"></span>
                                            <span style={{ marginLeft: '10px', fontWeight: 600, color: 'var(--secondary)', fontSize: '14px' }}>Multi-destination</span>
                                        </label>
                                    </div>
                                </div>

                                {form.multiDestination && (
                                    <div className="editor-field">
                                        <label>Additional Cities</label>
                                        <div className="editor-tag-list">
                                            {form.additionalCities.map((c, i) => (
                                                <span key={i} className="editor-tag">
                                                    {c}
                                                    <button onClick={() => removeTag("additionalCities", i)}>×</button>
                                                </span>
                                            ))}
                                        </div>
                                        <div className="editor-tag-input-row">
                                            <input
                                                type="text"
                                                value={cityInput}
                                                onChange={e => setCityInput(e.target.value)}
                                                onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag("additionalCities", cityInput, setCityInput))}
                                                placeholder="Add city"
                                                className="editor-input"
                                            />
                                            <button className="editor-tag-add" onClick={() => addTag("additionalCities", cityInput, setCityInput)}>+</button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* ═══ BLOCO 2 — DURAÇÃO ═══ */}
                    <div ref={el => { sectionRefs.current.duration = el; }} className={`editor-section ${openSections.has("duration") ? "open" : ""}`}>
                        <button className="editor-section-header" onClick={() => toggleSection("duration")}>
                            <span className="editor-section-icon">2</span>
                            <h2>Duration</h2>
                            <span className={`editor-section-badge ${isSectionComplete("duration") ? "complete" : "incomplete"}`}>
                                {isSectionComplete("duration") ? "Complete" : "Pending"}
                            </span>
                            <span className="editor-section-arrow">{openSections.has("duration") ? "▲" : "▼"}</span>
                        </button>
                        {openSections.has("duration") && (
                            <div className="editor-section-body">
                                <div className="editor-row">
                                    <div className="editor-field">
                                        <label>Number of days *</label>
                                        <input
                                            type="number"
                                            min={1}
                                            value={form.duration}
                                            onChange={e => setForm(f => ({ ...f, duration: parseInt(e.target.value) || 0 }))}
                                            onFocus={e => e.target.select()}
                                            className="editor-input"
                                        />
                                    </div>
                                    <div className="editor-field">
                                        <label>Number of nights</label>
                                        <input type="number" value={form.nights} readOnly className="editor-input readonly" />
                                    </div>
                                    <div className="editor-field">
                                        <label>Rating</label>
                                        <div className="pkg-duration-badge">
                                            {form.duration >= 1 ? getDurationLabel(form.duration) : "—"}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* ═══ BLOCO 3 — ESTILO DE VIAGEM ═══ */}
                    <div ref={el => { sectionRefs.current.style = el; }} className={`editor-section ${openSections.has("style") ? "open" : ""}`}>
                        <button className="editor-section-header" onClick={() => toggleSection("style")}>
                            <span className="editor-section-icon">3</span>
                            <h2>Travel Style</h2>
                            <span className={`editor-section-badge ${isSectionComplete("style") ? "complete" : "incomplete"}`}>
                                {isSectionComplete("style") ? "Complete" : "Pending"}
                            </span>
                            <span className="editor-section-arrow">{openSections.has("style") ? "▲" : "▼"}</span>
                        </button>
                        {openSections.has("style") && (
                            <div className="editor-section-body">
                                <p className="editor-field-hint">Select up to <strong>3</strong> styles ({form.travelStyles.length}/3)</p>
                                <div className="pkg-chip-grid">
                                    {TRAVEL_STYLES.map(ts => {
                                        const selected = form.travelStyles.includes(ts.key);
                                        const disabled = !selected && form.travelStyles.length >= 3;
                                        return (
                                            <button
                                                key={ts.key}
                                                className={`pkg-chip ${selected ? "selected" : ""} ${disabled ? "disabled" : ""}`}
                                                onClick={() => toggleChip(form.travelStyles, ts.key, 3, "travelStyles")}
                                                disabled={disabled}
                                            >
                                                {ts.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* ═══ BLOCO 4 — CATEGORIAS ═══ */}
                    <div ref={el => { sectionRefs.current.categories = el; }} className={`editor-section ${openSections.has("categories") ? "open" : ""}`}>
                        <button className="editor-section-header" onClick={() => toggleSection("categories")}>
                            <span className="editor-section-icon">4</span>
                            <h2>Thematic Categories</h2>
                            <span className={`editor-section-badge ${isSectionComplete("categories") ? "complete" : "incomplete"}`}>
                                {isSectionComplete("categories") ? "Complete" : "Pending"}
                            </span>
                            <span className="editor-section-arrow">{openSections.has("categories") ? "▲" : "▼"}</span>
                        </button>
                        {openSections.has("categories") && (
                            <div className="editor-section-body">
                                <p className="editor-field-hint">Minimum 1, maximum 5 ({form.categories.length}/5)</p>
                                <div className="pkg-chip-grid">
                                    {CATEGORY_OPTIONS.map(cat => {
                                        const selected = form.categories.includes(cat.key);
                                        const disabled = !selected && form.categories.length >= 5;
                                        return (
                                            <button
                                                key={cat.key}
                                                className={`pkg-chip ${selected ? "selected" : ""} ${disabled ? "disabled" : ""}`}
                                                onClick={() => toggleChip(form.categories, cat.key, 5, "categories")}
                                                disabled={disabled}
                                            >
                                                {cat.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* ═══ BLOCO 5 — PREÇO ═══ */}
                    <div ref={el => { sectionRefs.current.price = el; }} className={`editor-section ${openSections.has("price") ? "open" : ""}`}>
                        <button className="editor-section-header" onClick={() => toggleSection("price")}>
                            <span className="editor-section-icon">5</span>
                            <h2>Price</h2>
                            <span className={`editor-section-badge ${isSectionComplete("price") ? "complete" : "incomplete"}`}>
                                {isSectionComplete("price") ? "Complete" : "Pending"}
                            </span>
                            <span className="editor-section-arrow">{openSections.has("price") ? "▲" : "▼"}</span>
                        </button>
                        {openSections.has("price") && (
                            <div className="editor-section-body">
                                <div className="editor-row">
                                    <div className="editor-field">
                                        <label>Base price per person *</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={form.priceMin}
                                            onChange={e => setForm(f => ({ ...f, priceMin: parseFloat(e.target.value) || 0 }))}
                                            onFocus={e => e.target.select()}
                                            className="editor-input"
                                        />
                                    </div>
                                    <div className="editor-field">
                                        <label>Estimated maximum price</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={form.priceMax}
                                            onChange={e => setForm(f => ({ ...f, priceMax: parseFloat(e.target.value) || 0 }))}
                                            onFocus={e => e.target.select()}
                                            className="editor-input"
                                        />
                                    </div>
                                    <div className="editor-field">
                                        <label>Currency</label>
                                        <select
                                            value={form.currency}
                                            onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}
                                            className="editor-select"
                                        >
                                            {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div className="editor-row">
                                    <div className="editor-field">
                                        <label>Promotional price (optional)</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={form.promoPrice ?? ""}
                                            onChange={e => setForm(f => ({ ...f, promoPrice: e.target.value ? parseFloat(e.target.value) : null }))}
                                            onFocus={e => e.target.select()}
                                            placeholder="Leave blank if none"
                                            className="editor-input"
                                        />
                                    </div>
                                    <div className="editor-field">
                                        <label>Installments (max)</label>
                                        <input
                                            type="number"
                                            min={1}
                                            max={24}
                                            value={form.installments}
                                            onChange={e => setForm(f => ({ ...f, installments: parseInt(e.target.value) || 1 }))}
                                            className="editor-input"
                                        />
                                    </div>
                                </div>

                                <div className="editor-field">
                                    <label>Short description *</label>
                                    <textarea
                                        value={form.description}
                                        onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                                        placeholder="One sentence summarizing the package..."
                                        className="editor-textarea"
                                        rows={2}
                                    />
                                </div>

                                <div className="editor-field">
                                    <label>Cancellation policy</label>
                                    <textarea
                                        value={form.cancellationPolicy}
                                        onChange={e => setForm(f => ({ ...f, cancellationPolicy: e.target.value }))}
                                        placeholder="E.g., Free cancellation up to 7 days before departure..."
                                        className="editor-textarea"
                                        rows={2}
                                    />
                                </div>

                                <div className="editor-row">
                                    <label className="pkg-toggle-row">
                                        <input
                                            type="checkbox"
                                            checked={form.hasFreeCancellation}
                                            onChange={e => setForm(f => ({ ...f, hasFreeCancellation: e.target.checked }))}
                                        />
                                        <span>Free cancellation</span>
                                    </label>
                                    <label className="pkg-toggle-row">
                                        <input
                                            type="checkbox"
                                            checked={form.isAllInclusive}
                                            onChange={e => setForm(f => ({ ...f, isAllInclusive: e.target.checked }))}
                                        />
                                        <span>All Inclusive</span>
                                    </label>
                                    <label className="pkg-toggle-row">
                                        <input
                                            type="checkbox"
                                            checked={form.featured}
                                            onChange={e => setForm(f => ({ ...f, featured: e.target.checked }))}
                                        />
                                        <span>Highlight</span>
                                    </label>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* ═══ BLOCO 6 — INCLUSÕES E EXPERIÊNCIA ═══ */}
                    <div ref={el => { sectionRefs.current.inclusions = el; }} className={`editor-section ${openSections.has("inclusions") ? "open" : ""}`}>
                        <button className="editor-section-header" onClick={() => toggleSection("inclusions")}>
                            <span className="editor-section-icon">6</span>
                            <h2>Inclusions and Experience</h2>
                            <span className={`editor-section-badge ${isSectionComplete("inclusions") ? "complete" : "incomplete"}`}>
                                {isSectionComplete("inclusions") ? "Complete" : "Pending"}
                            </span>
                            <span className="editor-section-arrow">{openSections.has("inclusions") ? "▲" : "▼"}</span>
                        </button>
                        {openSections.has("inclusions") && (
                            <div className="editor-section-body">
                                {/* Includes */}
                                <div className="editor-field">
                                    <label>What's included</label>
                                    <div className="editor-tag-list">
                                        {form.includedItems.map((item, i) => (
                                            <span key={i} className="editor-tag">
                                                {item}
                                                <button onClick={() => removeTag("includedItems", i)}>×</button>
                                            </span>
                                        ))}
                                    </div>
                                    <div className="editor-tag-input-row">
                                        <input
                                            type="text"
                                            value={newInclude}
                                            onChange={e => setNewInclude(e.target.value)}
                                            onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag("includedItems", newInclude, setNewInclude))}
                                            placeholder="E.g., Flights, 4-star hotel..."
                                            className="editor-input"
                                        />
                                        <button className="editor-tag-add" onClick={() => addTag("includedItems", newInclude, setNewInclude)}>+</button>
                                    </div>
                                </div>

                                {/* Highlights */}
                                <div className="editor-field">
                                    <label>Package highlights</label>
                                    <div className="editor-tag-list">
                                        {form.highlights.map((h, i) => (
                                            <span key={i} className="editor-tag">
                                                {h}
                                                <button onClick={() => removeTag("highlights", i)}>×</button>
                                            </span>
                                        ))}
                                    </div>
                                    <div className="editor-tag-input-row">
                                        <input
                                            type="text"
                                            value={newHighlight}
                                            onChange={e => setNewHighlight(e.target.value)}
                                            onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag("highlights", newHighlight, setNewHighlight))}
                                            placeholder="E.g., Eiffel Tower tour..."
                                            className="editor-input"
                                        />
                                        <button className="editor-tag-add" onClick={() => addTag("highlights", newHighlight, setNewHighlight)}>+</button>
                                    </div>
                                </div>

                                {/* Descrição completa */}
                                <div className="editor-field">
                                    <label>Full description</label>
                                    <textarea
                                        value={form.fullDescription}
                                        onChange={e => setForm(f => ({ ...f, fullDescription: e.target.value }))}
                                        placeholder="Detailed package description..."
                                        className="editor-textarea"
                                        rows={4}
                                    />
                                </div>

                                {/* Intro emocional */}
                                <div className="editor-field">
                                    <label>Inspirational introduction</label>
                                    <textarea
                                        value={form.emotionalIntro}
                                        onChange={e => setForm(f => ({ ...f, emotionalIntro: e.target.value }))}
                                        placeholder="An inspiring sentence about the destination..."
                                        className="editor-textarea"
                                        rows={2}
                                    />
                                </div>

                                {/* Perfect for */}
                                <div className="editor-field">
                                    <label>Ideal audience</label>
                                    <div className="editor-tag-list">
                                        {form.perfectFor.map((p, i) => (
                                            <span key={i} className="editor-tag editor-tag-green">
                                                {p}
                                                <button onClick={() => removeTag("perfectFor", i)}>×</button>
                                            </span>
                                        ))}
                                    </div>
                                    <div className="editor-tag-input-row">
                                        <input
                                            type="text"
                                            value={newPerfectFor}
                                            onChange={e => setNewPerfectFor(e.target.value)}
                                            onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag("perfectFor", newPerfectFor, setNewPerfectFor))}
                                            placeholder="E.g., Couples, families with children..."
                                            className="editor-input"
                                        />
                                        <button className="editor-tag-add" onClick={() => addTag("perfectFor", newPerfectFor, setNewPerfectFor)}>+</button>
                                    </div>
                                </div>

                                {/* Not recommended for */}
                                <div className="editor-field">
                                    <label>Not recommended for</label>
                                    <div className="editor-tag-list">
                                        {form.notRecommendedFor.map((n, i) => (
                                            <span key={i} className="editor-tag editor-tag-red">
                                                {n}
                                                <button onClick={() => removeTag("notRecommendedFor", i)}>×</button>
                                            </span>
                                        ))}
                                    </div>
                                    <div className="editor-tag-input-row">
                                        <input
                                            type="text"
                                            value={newNotFor}
                                            onChange={e => setNewNotFor(e.target.value)}
                                            onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag("notRecommendedFor", newNotFor, setNewNotFor))}
                                            placeholder="E.g., People with limited mobility..."
                                            className="editor-input"
                                        />
                                        <button className="editor-tag-add" onClick={() => addTag("notRecommendedFor", newNotFor, setNewNotFor)}>+</button>
                                    </div>
                                </div>

                                {/* Important info */}
                                <div className="editor-field">
                                    <label>Important information</label>
                                    <div className="editor-tag-list">
                                        {form.importantInfo.map((info, i) => (
                                            <span key={i} className="editor-tag">
                                                {info}
                                                <button onClick={() => removeTag("importantInfo", i)}>×</button>
                                            </span>
                                        ))}
                                    </div>
                                    <div className="editor-tag-input-row">
                                        <input
                                            type="text"
                                            value={newImportant}
                                            onChange={e => setNewImportant(e.target.value)}
                                            onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag("importantInfo", newImportant, setNewImportant))}
                                            placeholder="E.g., Valid passport required..."
                                            className="editor-input"
                                        />
                                        <button className="editor-tag-add" onClick={() => addTag("importantInfo", newImportant, setNewImportant)}>+</button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* ═══ BLOCO 7 — ROTEIRO DIA A DIA ═══ */}
                    <div ref={el => { sectionRefs.current.itinerary = el; }} className={`editor-section ${openSections.has("itinerary") ? "open" : ""}`}>
                        <button className="editor-section-header" onClick={() => toggleSection("itinerary")}>
                            <span className="editor-section-icon">7</span>
                            <h2>Day-by-day Itinerary</h2>
                            <span className={`editor-section-badge ${isSectionComplete("itinerary") ? "complete" : "incomplete"}`}>
                                {pkgDays.length > 0 ? `${pkgDays.length} dia(s)` : "Pending"}
                            </span>
                            <span className="editor-section-arrow">{openSections.has("itinerary") ? "▲" : "▼"}</span>
                        </button>
                        {openSections.has("itinerary") && (
                            <div className="editor-section-body">
                                <p className="editor-field-hint">Describe what travelers will do each day. More detail helps build trust.</p>
                                {pkgDays.map((day, di) => (
                                    <div className="editor-day-card" key={di}>
                                        <div className="editor-day-header">
                                            <div className="editor-day-number">
                                                <div className="editor-day-badge">{di + 1}</div>
                                                <input
                                                    className="editor-day-title-input"
                                                    value={day.title}
                                                    onChange={e => updatePkgDay(di, "title", e.target.value)}
                                                    placeholder={`Day ${di + 1} Title — e.g., Arrival in Paris`}
                                                />
                                            </div>
                                            <button className="btn-remove" onClick={() => removePkgDay(di)}>🗑️</button>
                                        </div>
                                        <div className="editor-day-body">
                                            <div className="editor-field">
                                                <label>Day summary</label>
                                                <input
                                                    className="editor-input"
                                                    value={day.summary}
                                                    onChange={e => updatePkgDay(di, "summary", e.target.value)}
                                                    placeholder="E.g., Arrival, city tour and dinner in Le Marais"
                                                />
                                            </div>
                                            <div className="editor-field">
                                                <label>Full day description</label>
                                                <textarea
                                                    className="editor-textarea"
                                                    rows={3}
                                                    value={day.description}
                                                    onChange={e => updatePkgDay(di, "description", e.target.value)}
                                                    placeholder="Describe how the day unfolds, what's included and helpful tips..."
                                                />
                                            </div>
                                            <div className="editor-activities">
                                                <div className="editor-activities-label">Activities / stops for the day ({day.activities.length})</div>
                                                {day.activities.map((act, ai) => (
                                                    <div className="editor-activity-card" key={ai}>
                                                        <div className="editor-activity-row">
                                                            <TimeInput className="editor-act-time" value={act.time} onCommit={v => updatePkgActivity(di, ai, "time", v)} placeholder="9:00 AM" />
                                                            <input className="editor-act-title" value={act.title} onChange={e => updatePkgActivity(di, ai, "title", e.target.value)} placeholder="E.g., Visit the Eiffel Tower" style={{ flex: 2 }} />
                                                            <input className="editor-act-dur" value={act.duration} onChange={e => updatePkgActivity(di, ai, "duration", e.target.value)} placeholder="2h" />
                                                            <button className="btn-remove" onClick={() => removePkgActivity(di, ai)}>✕</button>
                                                        </div>
                                                        <div className="editor-activity-row">
                                                            <input className="editor-input" value={act.location} onChange={e => updatePkgActivity(di, ai, "location", e.target.value)} placeholder="📍 Location / Address" />
                                                        </div>
                                                        <div className="editor-activity-row">
                                                            <textarea value={act.tips} onChange={e => updatePkgActivity(di, ai, "tips", e.target.value)} placeholder="💡 Tip about this stop..." style={{ minHeight: 40, width: "100%" }} className="editor-textarea" rows={2} />
                                                        </div>
                                                    </div>
                                                ))}
                                                <button className="btn-add-item" onClick={() => addPkgActivity(di)}>+ Activity</button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                <button className="btn-add-item full-width" onClick={addPkgDay}>+ Add Day</button>
                                {pkgDays.length === 0 && <p className="editor-field-hint" style={{ marginTop: 8 }}>💡 Optional but highly recommended — packages with detailed itineraries convert 3x better.</p>}
                            </div>
                        )}
                    </div>

                    {/* ═══ BLOCO 8 — SAÍDAS E DISPONIBILIDADE ═══ */}
                    <div ref={el => { sectionRefs.current.departures = el; }} className={`editor-section ${openSections.has("departures") ? "open" : ""}`}>
                        <button className="editor-section-header" onClick={() => toggleSection("departures")}>
                            <span className="editor-section-icon">8</span>
                            <h2>Departures and Availability</h2>
                            <span className={`editor-section-badge ${isSectionComplete("departures") ? "complete" : "incomplete"}`}>
                                {departures.length > 0 ? `${departures.length} departure(s)` : "Pending"}
                            </span>
                            <span className="editor-section-arrow">{openSections.has("departures") ? "▲" : "▼"}</span>
                        </button>
                        {openSections.has("departures") && (
                            <div className="editor-section-body">
                                <p className="editor-field-hint">Set available trip dates, price per person and available spots.</p>

                                {departures.map((dep, di) => (
                                    <div key={di} className="editor-day-card" style={{ borderLeft: dep.status === 'ESGOTADO' ? '4px solid #e53e3e' : dep.status === 'QUASE_LOTADO' ? '4px solid #f6ad55' : '4px solid #38a169' }}>
                                        <div className="editor-day-header">
                                            <div className="editor-day-number" style={{ flex: 1 }}>
                                                <div className="editor-day-badge" style={{ background: dep.status === 'ESGOTADO' ? '#e53e3e' : dep.status === 'QUASE_LOTADO' ? '#f6ad55' : '#38a169' }}>
                                                    {di + 1}
                                                </div>
                                                <div style={{ flex: 1 }}>
                                                    <strong style={{ fontSize: 15 }}>
                                                        {dep.startDate ? new Date(dep.startDate + 'T12:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'long', year: 'numeric' }) : 'New Departure'}
                                                    </strong>
                                                    {!dep.editing && dep.startDate && (
                                                        <div style={{ fontSize: 13, color: '#718096', marginTop: 2 }}>
                                                            {BASE_CURRENCY_SYMBOL}{dep.price.toLocaleString(BASE_LOCALE)} · VAMO spots: {dep.capacityVamoAvailable}/{dep.capacityVamo} · {dep.status}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', gap: 6 }}>
                                                <button className="btn-add-item" onClick={() => toggleDepartureEdit(di)} title={dep.editing ? 'Save' : 'Edit'}>
                                                    {dep.editing ? '💾' : '✏️'}
                                                </button>
                                                <button className="btn-add-item" onClick={() => duplicateDeparture(di)} title="Duplicate departure">📋</button>
                                                {dep.status !== 'ESGOTADO' && (
                                                    <button className="btn-add-item" onClick={() => updateDeparture(di, 'status', 'ENCERRADA')} title="Close sales">🔒</button>
                                                )}
                                                <button className="btn-remove" onClick={() => removeDeparture(di)}>🗑️</button>
                                            </div>
                                        </div>

                                        {dep.editing && (
                                            <div className="editor-day-body">
                                                <div className="editor-row">
                                                    <div className="editor-field">
                                                        <label>Trip start date *</label>
                                                        <input
                                                            type="date"
                                                            value={dep.startDate}
                                                            onChange={e => updateDeparture(di, 'startDate', e.target.value)}
                                                            className="editor-input"
                                                        />
                                                    </div>
                                                    <div className="editor-field">
                                                        <label>Price per person ({BASE_CURRENCY_SYMBOL}) *</label>
                                                        <input
                                                            type="number"
                                                            value={dep.price || ''}
                                                            onChange={e => updateDeparture(di, 'price', parseFloat(e.target.value) || 0)}
                                                            placeholder="7200"
                                                            className="editor-input"
                                                            min={0}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="editor-row">
                                                    <div className="editor-field">
                                                        <label>Total group capacity</label>
                                                        <input
                                                            type="number"
                                                            value={dep.capacityTotal || ''}
                                                            onChange={e => updateDeparture(di, 'capacityTotal', parseInt(e.target.value) || 0)}
                                                            placeholder="20"
                                                            className="editor-input"
                                                            min={1}
                                                        />
                                                    </div>
                                                    <div className="editor-field">
                                                        <label>Spots available to VAMO *</label>
                                                        <input
                                                            type="number"
                                                            value={dep.capacityVamo || ''}
                                                            onChange={e => {
                                                                const v = parseInt(e.target.value) || 0;
                                                                updateDeparture(di, 'capacityVamo', v);
                                                                updateDeparture(di, 'capacityVamoAvailable', v);
                                                            }}
                                                            placeholder="10"
                                                            className="editor-input"
                                                            min={1}
                                                            max={dep.capacityTotal}
                                                        />
                                                        <span className="editor-field-hint" style={{ fontSize: 11 }}>Number of spots for this departure sold through VAMO.</span>
                                                    </div>
                                                </div>
                                                <div className="editor-row">
                                                    <div className="editor-field">
                                                        <label>Minimum participants</label>
                                                        <input
                                                            type="number"
                                                            value={dep.minPeople ?? ''}
                                                            onChange={e => updateDeparture(di, 'minPeople', e.target.value ? parseInt(e.target.value) : null)}
                                                            placeholder="E.g., 10"
                                                            className="editor-input"
                                                            min={0}
                                                        />
                                                        <span className="editor-field-hint" style={{ fontSize: 11 }}>Minimum people needed to confirm the trip. Leave blank if there is no minimum.</span>
                                                    </div>
                                                    <div className="editor-field">
                                                        <label>Departure status</label>
                                                        <select
                                                            value={dep.status}
                                                            onChange={e => updateDeparture(di, 'status', e.target.value)}
                                                            className="editor-input"
                                                        >
                                                            <option value="ABERTA">🟢 Open</option>
                                                            <option value="QUASE_LOTADO">🟡 Almost full</option>
                                                            <option value="ESGOTADO">🔴 Sold out</option>
                                                            <option value="ENCERRADA">⚫ Closed</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}

                                <button className="btn-add-item full-width" onClick={addDeparture}>+ Add departure</button>
                                {departures.length === 0 && <p className="editor-field-hint" style={{ marginTop: 8 }}>📅 Add at least one departure date so travelers can book.</p>}
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
}
