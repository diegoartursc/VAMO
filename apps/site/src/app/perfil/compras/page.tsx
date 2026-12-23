"use client";

import { useEffect, useState } from "react";
import EmptyState from "../_components/EmptyState";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333/api";

interface Purchase {
    id: string;
    title: string;
    destination?: string;
    purchaseDate?: string;
}

export default function ComprasPage() {
    const [items, setItems] = useState<Purchase[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const token = localStorage.getItem("vamo_access_token");
        if (!token) {
            setError("Entre para ver suas compras.");
            setItems([]);
            return;
        }
        fetch(`${API_BASE_URL}/my-trips`, { headers: { Authorization: `Bearer ${token}` } })
            .then(async (res) => {
                if (!res.ok) throw new Error("Não foi possível carregar suas compras.");
                return res.json();
            })
            .then((data) => {
                const rows = Array.isArray(data?.purchasedItineraries) ? data.purchasedItineraries : [];
                setItems(rows.map((row: Purchase) => ({
                    id: row.id,
                    title: row.title,
                    destination: row.destination,
                    purchaseDate: row.purchaseDate,
                })));
            })
            .catch((cause) => {
                setError(cause instanceof Error ? cause.message : "Não foi possível carregar suas compras.");
                setItems([]);
            });
    }, []);

    if (items === null) return <p style={{ color: "#6b7280" }}>Carregando compras…</p>;
    if (error) return <p style={{ color: "#b91c1c" }}>{error}</p>;
    if (items.length === 0) {
        return (
            <EmptyState
                title="Minhas compras"
                subtitle="Roteiros e pacotes que você adquiriu aparecem aqui."
                emoji="🧳"
                ctaHref="/criadores"
                ctaLabel="Explorar roteiros"
                description="Depois da compra, você acessa o material completo no aplicativo VAMO."
            />
        );
    }

    return (
        <div>
            <h1 style={{ fontSize: 32, fontWeight: 700, margin: "16px 0 24px" }}>Minhas compras</h1>
            <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 12 }}>
                {items.map((item) => (
                    <li key={item.id} style={{ background: "#fff", borderRadius: 16, padding: 16, border: "1px solid rgba(0,0,0,0.06)" }}>
                        <strong>{item.title}</strong>
                        <div style={{ color: "#6b7280", marginTop: 4 }}>
                            {[item.destination, item.purchaseDate].filter(Boolean).join(" · ")}
                        </div>
                    </li>
                ))}
            </ul>
            <p style={{ color: "#6b7280", marginTop: 16 }}>O roteiro completo abre no aplicativo VAMO, em Meus roteiros.</p>
        </div>
    );
}
