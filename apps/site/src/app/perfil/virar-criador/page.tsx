import EmptyState from "../_components/EmptyState";

export default function VirarCriadorPage() {
    return (
        <EmptyState
            title="Become a VAMO creator"
            subtitle="Turn your trips into itineraries other travelers can buy."
            emoji="✨"
            ctaHref="/dashboard/roteiro/novo"
            ctaLabel="Create first itinerary"
            description="Publishing your first itinerary activates Creator mode on your account, unlocking dashboard, sales and analytics tools."
        />
    );
}
