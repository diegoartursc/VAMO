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
            setError("Sign in to view your purchases.");
            setItems([]);
            return;
        }
        fetch(`${API_BASE_URL}/my-trips`, { headers: { Authorization: `Bearer ${token}` } })
            .then(async (res) => {
                if (!res.ok) throw new Error("Unable to load your purchases.");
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
                setError(cause instanceof Error ? cause.message : "Unable to load your purchases.");
                setItems([]);
            });
    }, []);

    if (items === null) return <p style={{ color: "#6b7280" }}>Loading purchases…</p>;
    if (error) return <p style={{ color: "#b91c1c" }}>{error}</p>;
    if (items.length === 0) {
        return (
            <EmptyState
                title="My purchases"
                subtitle="Your purchased itineraries and packages appear here."
                emoji="🧳"
                ctaHref="/criadores"
                ctaLabel="Explore itineraries"
                description="After purchasing, access the full content in the VAMO app."
            />
        );
    }

    return (
        <div>
            <h1 style={{ fontSize: 32, fontWeight: 700, margin: "16px 0 24px" }}>My purchases</h1>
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
            <p style={{ color: "#6b7280", marginTop: 16 }}>Open the full itinerary in the VAMO app under My itineraries.</p>
        </div>
    );
}
