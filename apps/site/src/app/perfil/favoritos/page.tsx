"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import EmptyState from "../_components/EmptyState";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333/api";

interface SavedItinerary {
    id: string;
    title: string;
    destination?: string;
    price?: number;
    currency?: string;
}

export default function FavoritosPage() {
    const [items, setItems] = useState<SavedItinerary[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const token = localStorage.getItem("vamo_access_token");
        if (!token) {
            setError("Sign in to view your favorites.");
            setItems([]);
            return;
        }
        fetch(`${API_BASE_URL}/saved-items`, { headers: { Authorization: `Bearer ${token}` } })
            .then(async (res) => {
                if (!res.ok) throw new Error("Unable to load favorites.");
                return res.json();
            })
            .then(async (data) => {
                const ids: string[] = Array.isArray(data?.itineraryIds) ? data.itineraryIds : [];
                const rows = await Promise.all(ids.map(async (id) => {
                    const res = await fetch(`${API_BASE_URL}/itineraries/${id}`);
                    if (!res.ok) return null;
                    const itinerary = await res.json();
                    return { id, title: itinerary.title, destination: itinerary.destination, price: itinerary.price, currency: itinerary.currency };
                }));
                setItems(rows.filter((row) => row !== null) as SavedItinerary[]);
            })
            .catch((cause) => {
                setError(cause instanceof Error ? cause.message : "Unable to load favorites.");
                setItems([]);
            });
    }, []);

    if (items === null) return <p style={{ color: "#6b7280" }}>Loading favorites…</p>;
    if (error) return <p style={{ color: "#b91c1c" }}>{error}</p>;
    if (items.length === 0) {
        return (
            <EmptyState
                title="Your favorites"
                subtitle="Itineraries saved for later appear here."
                emoji="❤️"
                ctaHref="/criadores"
                ctaLabel="Explore itineraries"
                description="When you favorite an itinerary while browsing, it appears in this list."
            />
        );
    }

    return (
        <div>
            <h1 style={{ fontSize: 32, fontWeight: 700, margin: "16px 0 24px" }}>Your favorites</h1>
            <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 12 }}>
                {items.map((item) => (
                    <li key={item.id} style={{ background: "#fff", borderRadius: 16, padding: 16, border: "1px solid rgba(0,0,0,0.06)" }}>
                        <strong>{item.title}</strong>
                        {item.destination ? <div style={{ color: "#6b7280", marginTop: 4 }}>{item.destination}</div> : null}
                    </li>
                ))}
            </ul>
        </div>
    );
}
