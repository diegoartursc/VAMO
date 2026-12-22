import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ScrollView } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { reportReview } from '../../services/api';
import { notify } from '../../utils/notify';
import { Btn, C, Dialog, DialogTitle, SANS } from '../v6';
import { Icon } from '../common/Icons';
import { CreatorAvatar } from '../common/CreatorAvatar';
import { resolveAvatarUrl } from '../../utils/avatar';
import { useMediaLightbox } from '../common/MediaLightbox';

interface Review {
    id: string;
    user: {
        name: string;
        initial: string;
        avatar: string;
        location?: string;
    };
    rating: number;
    date: string;
    text: string;
    verified?: boolean;
    photos?: string[];
    response?: {
        text: string;
        date: string;
    };
}

const REPORT_REASONS: { key: string; label: string }[] = [
    { key: 'spam', label: 'Spam or advertising' },
    { key: 'offensive', label: 'Offensive or abusive' },
    { key: 'fake', label: 'Fake or not from a real buyer' },
    { key: 'irrelevant', label: 'Not about this itinerary' },
    { key: 'other', label: 'Something else' },
];

interface ReviewsSectionProps {
    reviews: Review[];
    averageRating: number;
    totalReviews: number;
    categoryRatings?: {
        guide?: number;
        transport?: number;
        value?: number;
    };
    communityPhotos?: string[];
    topRatedSummary?: string;
}

export default function PremiumReviewsSection({
    reviews,
    averageRating,
    totalReviews,
    categoryRatings,
    communityPhotos,
    topRatedSummary,
}: ReviewsSectionProps) {
    const [showAllReviews, setShowAllReviews] = useState(false);
    const { accessToken, isAuthenticated } = useAuth();
    const [reportingId, setReportingId] = useState<string | null>(null);
    const [sendingReport, setSendingReport] = useState(false);

    const openReport = (reviewId: string) => {
        if (!isAuthenticated) {
            notify({ title: 'Sign in to report', message: 'Sign in to your account to report a review.' });
            return;
        }
        setReportingId(reviewId);
    };

    const submitReport = async (reason: string) => {
        if (!reportingId) return;
        setSendingReport(true);
        try {
            await reportReview(reportingId, { reason }, accessToken);
            setReportingId(null);
            notify({ title: 'Report sent', message: 'Thanks. Our team will review it.', variant: 'success' });
        } catch (err: any) {
            setReportingId(null);
            notify({ title: 'Couldn\'t send report', message: err?.message || 'Please try again.', variant: 'error' });
        } finally {
            setSendingReport(false);
        }
    };
    const displayedReviews = showAllReviews ? reviews : reviews.slice(0, 3);

    // Lightbox compartilhado pra fotos da comunidade e por review. `open`
    // aceita lista + index + título — o usuário sempre cai na foto tocada.
    const lightbox = useMediaLightbox();

    // Fotos da comunidade já vêm flat; mapeia pra shape do lightbox.
    const communityItems = useMemo(
        () => (communityPhotos ?? []).map(url => ({ url, type: 'image' as const })),
        [communityPhotos],
    );

    /**
     * Renderiza 5 estrelas. Bug histórico: a versão anterior passava
     * `color` (que vira o STROKE da estrela no Icon) e `strokeWidth=0` para
     * estrelas preenchidas — mas NÃO passava `fill`. Como o Icon default
     * `fill='none'`, as estrelas "cheias" ficavam invisíveis (zero stroke
     * + nada de preenchimento = nada renderizado). Por isso o card do
     * Diego mostrava só o nome e a data, sem estrelas amarelas.
     * Fix: passar `fill='#F59E0B'` quando estrela <= rating.
     */
    const renderStars = (rating: number, size = 16) => (
        <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= rating;
                return (
                    <Icon
                        key={star}
                        name="star"
                        size={size}
                        color={filled ? '#F59E0B' : '#d8dfda'}
                        fill={filled ? '#F59E0B' : 'transparent'}
                        strokeWidth={filled ? 0 : 1.5}
                    />
                );
            })}
        </View>
    );

    const renderRatingBar = (label: string, rating: number) => (
        <View key={label} style={styles.ratingBarRow}>
            <Text style={styles.ratingLabel}>{label}</Text>
            <View style={styles.barContainer}>
                <View style={[styles.barFill, { width: `${(rating / 5) * 100}%` as any }]} />
            </View>
            <Text style={styles.ratingValue}>{rating.toFixed(1)}</Text>
        </View>
    );

    return (
        <View style={styles.container}>
            {/* ── Aggregate Rating ── */}
            <View style={styles.aggregateSection}>
                <Text style={styles.aggregateTitle}>Reviews</Text>
                <View style={styles.ratingDisplay}>
                    <Icon name="star" size={38} color="#F59E0B" fill="#F59E0B" />
                    <Text style={styles.ratingNumber}>{averageRating.toFixed(1)}</Text>
                    <View style={styles.ratingMeta}>
                        <Text style={styles.ratingCount}>
                            {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
                        </Text>
                        <Text style={styles.ratingTrust}>100% authentic</Text>
                    </View>
                </View>
            </View>

            {/* ── Top-Rated Summary ── */}
            {topRatedSummary && (
                <View style={styles.summarySection}>
                    <View style={styles.summaryIconWrap}>
                        <Icon name="heart" size={14} color={C.green} strokeWidth={2} />
                    </View>
                    <Text style={styles.summaryText}>{topRatedSummary}</Text>
                </View>
            )}

            {/* ── Category Ratings ── */}
            {categoryRatings && (
                <View style={styles.categorySection}>
                    {categoryRatings.guide && renderRatingBar('Guide', categoryRatings.guide)}
                    {categoryRatings.transport && renderRatingBar('Transportation', categoryRatings.transport)}
                    {categoryRatings.value && renderRatingBar('Value', categoryRatings.value)}
                </View>
            )}

            {/* ── Community Photos ── */}
            {communityPhotos && communityPhotos.length > 0 && (
                <View style={styles.photosSection}>
                    <Text style={styles.photosTitle}>Community photos</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                        {communityPhotos.map((photo, index) => (
                            <TouchableOpacity
                                key={index}
                                style={styles.photoWrapper}
                                activeOpacity={0.85}
                                accessibilityLabel={`Community photo ${index + 1}`}
                                onPress={() => lightbox.open(communityItems, index, 'Community photos')}
                            >
                                <Image source={{ uri: photo }} style={styles.communityPhoto} />
                                {index === communityPhotos.length - 1 && communityPhotos.length > 3 && (
                                    <View style={styles.photoOverlay}>
                                        <Text style={styles.photoOverlayText}>+{communityPhotos.length - 3}</Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            )}

            {/* ── Individual Reviews ── */}
            <View style={styles.reviewsList}>
                {displayedReviews.map((review) => (
                    <View key={review.id} style={styles.reviewCard}>
                        {/* Stars + header row */}
                        <View style={styles.reviewHeader}>
                            {resolveAvatarUrl(review.user.avatar) ? (
                                <CreatorAvatar avatar={review.user.avatar} name={review.user.name} size={40} style={styles.avatar} />
                            ) : (
                                // Sem foto real: mantém o design de inicial sobre cor
                                // (review.user.avatar guarda uma COR, não URL, nos dados legados).
                                <View style={[styles.avatar, { backgroundColor: review.user.avatar }]}>
                                    <Text style={styles.avatarText}>{review.user.initial}</Text>
                                </View>
                            )}
                            <View style={styles.userInfo}>
                                <Text style={styles.userName}>
                                    {review.user.name}{review.user.location ? ` · ${review.user.location}` : ''}
                                </Text>
                                <View style={styles.metaRow}>
                                    {renderStars(review.rating, 13)}
                                    <Text style={styles.reviewRatingNumber}>
                                        {Number(review.rating || 0).toFixed(1)}
                                    </Text>
                                    <Text style={styles.reviewDate}>{review.date}</Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                style={styles.menuButton}
                                accessibilityLabel="Report this review"
                                onPress={() => openReport(review.id)}
                            >
                                <Icon name="more-horizontal" size={18} color={C.muted} />
                            </TouchableOpacity>
                        </View>

                        {/* Verified badge */}
                        {review.verified && (
                            <View style={styles.verifiedRow}>
                                <Icon name="verified" size={13} color={C.green} />
                                <Text style={styles.verifiedBadge}>Verified purchase</Text>
                            </View>
                        )}

                        {/* Review text */}
                        <Text style={styles.reviewText}>{review.text}</Text>

                        {/* Photos — clicáveis: cada uma abre o lightbox na
                            galeria desta review específica, no índice tocado. */}
                        {review.photos && review.photos.length > 0 && (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.reviewPhotos} contentContainerStyle={{ gap: 8 }}>
                                {review.photos.map((photo, index) => {
                                    const items = review.photos!.map(url => ({ url, type: 'image' as const }));
                                    return (
                                        <TouchableOpacity
                                            key={index}
                                            activeOpacity={0.85}
                                            accessibilityLabel={`Photo ${index + 1} from ${review.user.name}'s review`}
                                            onPress={() => lightbox.open(items, index, `Review · ${review.user.name}`)}
                                        >
                                            <Image source={{ uri: photo }} style={styles.reviewPhoto} />
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                        )}

                        {/* Creator response */}
                        {review.response && (
                            <View style={styles.responseContainer}>
                                <View style={styles.responseHeader}>
                                    <Icon name="circle-user" size={14} color={C.green} />
                                    <Text style={styles.responseTitle}>Creator's response</Text>
                                    <Text style={styles.responseDate}>{review.response.date}</Text>
                                </View>
                                <Text style={styles.responseText}>{review.response.text}</Text>
                            </View>
                        )}
                    </View>
                ))}
            </View>

            {reviews.length > 3 && (
                <Btn soft label={showAllReviews ? 'Show less' : `See all ${reviews.length} reviews`}
                    onPress={() => setShowAllReviews(current => !current)} />
            )}

            {/* Lightbox compartilhado — renderiza apenas quando uma foto é tocada. */}
            {lightbox.element}

            <Dialog visible={!!reportingId} onClose={() => setReportingId(null)}>
                        <DialogTitle>Report this review</DialogTitle>
                        <Text style={styles.reportSubtitle}>Why are you reporting it? Our team reviews every report.</Text>
                        {REPORT_REASONS.map(r => (
                            <TouchableOpacity
                                key={r.key}
                                style={styles.reportOption}
                                disabled={sendingReport}
                                onPress={() => submitReport(r.key)}
                            >
                                <Text style={styles.reportOptionText}>{r.label}</Text>
                            </TouchableOpacity>
                        ))}
                        <TouchableOpacity style={styles.reportCancel} onPress={() => setReportingId(null)}>
                            <Text style={styles.reportCancelText}>Cancel</Text>
                        </TouchableOpacity>
            </Dialog>
        </View>
    );
}

const styles = StyleSheet.create({
    reportSubtitle: { fontFamily: SANS, fontSize: 13, color: C.body, marginTop: 4, marginBottom: 12, lineHeight: 18 },
    reportOption: { paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.line },
    reportOptionText: { fontFamily: SANS, fontSize: 15, color: C.ink, fontWeight: '600' },
    reportCancel: { paddingTop: 14, alignItems: 'center' },
    reportCancelText: { fontFamily: SANS, fontSize: 15, color: C.body, fontWeight: '600' },
    container: {
        paddingVertical: 8,
    },

    // ── Aggregate Rating ──
    aggregateSection: {
        paddingBottom: 20,
        borderBottomWidth: 1,
        borderBottomColor: C.line,
        marginBottom: 20,
    },
    aggregateTitle: {
        fontFamily: 'VamoDisplay',
        fontSize: 36,
        letterSpacing: -1.4,
        color: C.ink,
        marginBottom: 12,
    },
    ratingDisplay: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: C.soft,
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: C.line,
    },
    ratingNumber: {
        fontFamily: SANS, fontSize: 44,
        fontWeight: '600',
        color: C.ink,
        letterSpacing: -1.5,
        lineHeight: 48,
    },
    ratingMeta: {
        marginLeft: 4,
        justifyContent: 'center',
    },
    ratingCount: {
        fontFamily: SANS, fontSize: 15,
        fontWeight: '600',
        color: C.ink,
    },
    ratingTrust: {
        fontFamily: SANS, fontSize: 13,
        color: C.muted,
        marginTop: 2,
    },
    starsRow: {
        flexDirection: 'row',
        gap: 3,
        marginBottom: 4,
    },

    // ── Summary ──
    summarySection: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 12,
        backgroundColor: C.green + '0D',
        borderRadius: 12,
        marginBottom: 20,
        gap: 10,
        borderWidth: 1,
        borderColor: C.green + '1A',
    },
    summaryIconWrap: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: C.green + '18',
        alignItems: 'center',
        justifyContent: 'center',
    },
    summaryText: {
        flex: 1,
        fontFamily: SANS, fontSize: 14,
        fontWeight: '600',
        color: C.ink,
        lineHeight: 20,
    },

    // ── Category Rating Bars ──
    categorySection: {
        gap: 14,
        marginBottom: 24,
        backgroundColor: C.soft,
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: C.line,
    },
    ratingBarRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    ratingLabel: {
        fontFamily: SANS, fontSize: 14,
        color: C.body,
        width: 120,
        fontWeight: '500',
    },
    barContainer: {
        flex: 1,
        height: 6,
        backgroundColor: C.line,
        borderRadius: 3,
        overflow: 'hidden',
    },
    barFill: {
        height: '100%',
        backgroundColor: C.green,
        borderRadius: 3,
    },
    ratingValue: {
        fontFamily: SANS, fontSize: 14,
        fontWeight: '600',
        color: C.ink,
        width: 36,
        textAlign: 'right',
    },

    // ── Community Photos ──
    photosSection: {
        marginBottom: 24,
    },
    photosTitle: {
        fontFamily: SANS, fontSize: 16,
        fontWeight: '600',
        color: C.ink,
        marginBottom: 12,
    },
    photoWrapper: {
        position: 'relative',
    },
    communityPhoto: {
        width: 130,
        height: 170,
        borderRadius: 12,
    },
    photoOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.45)',
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    photoOverlayText: {
        fontFamily: SANS, fontSize: 22,
        fontWeight: '600',
        color: '#fff',
    },

    // ── Review Cards ──
    reviewsList: {
        gap: 16,
    },
    reviewCard: {
        backgroundColor: C.paper,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: C.line,
    },
    reviewHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 10,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
    },
    avatarText: {
        color: '#fff',
        fontWeight: '600',
        fontFamily: SANS, fontSize: 16,
    },
    userInfo: {
        flex: 1,
    },
    userName: {
        fontFamily: SANS, fontSize: 14,
        fontWeight: '600',
        color: C.ink,
        marginBottom: 4,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    reviewRatingNumber: {
        fontFamily: SANS, fontSize: 12.5,
        fontWeight: '600',
        color: '#B45309',
    },
    reviewDate: {
        fontFamily: SANS, fontSize: 12,
        color: C.muted,
    },
    menuButton: {
        padding: 4,
    },
    verifiedRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginBottom: 10,
    },
    verifiedBadge: {
        fontFamily: SANS, fontSize: 12,
        color: C.green,
        fontWeight: '600',
    },
    reviewText: {
        fontFamily: SANS, fontSize: 14,
        color: C.ink,
        lineHeight: 21,
        marginBottom: 12,
    },
    reviewPhotos: {
        marginBottom: 12,
    },
    reviewPhoto: {
        width: 80,
        height: 80,
        borderRadius: 10,
    },

    // ── Creator Response ──
    responseContainer: {
        backgroundColor: C.soft,
        padding: 12,
        borderLeftWidth: 3,
        borderLeftColor: C.green,
        borderRadius: 10,
        marginTop: 4,
    },
    responseHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 6,
    },
    responseTitle: {
        fontFamily: SANS, fontSize: 13,
        fontWeight: '600',
        color: C.ink,
        flex: 1,
    },
    responseDate: {
        fontFamily: SANS, fontSize: 11,
        color: C.muted,
    },
    responseText: {
        fontFamily: SANS, fontSize: 13,
        color: C.body,
        lineHeight: 19,
    },

});
