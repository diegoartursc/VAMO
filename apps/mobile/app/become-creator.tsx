import { Page, Head, Box, P, Actions, Btn, Blank, Loading, Perk, LinkRow } from '../src/components/v6';
/**
 * VAMO Mobile — Onboarding "Torne-se um Roteirista"
 * 4 steps premium com design refinado, animações e ícones consistentes.
 */

import React, { useState, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Platform,
    StatusBar,
    ActivityIndicator,
    Animated,
    ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { safeBack } from '../src/utils/navigation';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { CREATOR_SHARE_PERCENT, PLATFORM_COMMISSION_PERCENT } from '@vamo/shared/itinerary';
import { theme } from '../src/theme/theme';
import { useDesktop } from '../src/hooks/useDesktop';
import { haptics } from '../src/services/haptics';
import { useAuth } from '../src/contexts/AuthContext';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

// ─── Slide data ────────────────────────────────────────────────
const SLIDES = [
    {
        key: 'earn',
        bg: 'gradient' as const,
        icon: 'earth' as IoniconName,
        title: 'Earn money\nfrom your trips',
        subtitle: 'Turn real experiences into digital itineraries that other travelers can buy.',
        checks: [
            "Sell itineraries from trips you've already taken",
            'Share real tips, costs and shortcuts',
            'Help travelers plan with more confidence',
        ],
        cta: 'Get started',
    },
    {
        key: 'why',
        bg: 'white' as const,
        icon: 'star' as IoniconName,
        title: 'Why become a VAMO Creator?',
        subtitle: 'Use your experience to earn income, build a reputation and make an impact.',
        benefits: [
            {
                icon: 'wallet-outline' as IoniconName,
                title: 'Income from content',
                text: 'Your itinerary can keep selling long after the trip.',
            },
            {
                icon: 'globe-outline' as IoniconName,
                title: 'Reach travelers',
                text: 'Your knowledge helps people choose better.',
            },
            {
                icon: 'star-outline' as IoniconName,
                title: 'Credibility',
                text: 'Well-reviewed itineraries strengthen your reputation.',
            },
            {
                icon: 'shield-checkmark-outline' as IoniconName,
                title: 'VAMO support',
                text: 'Our team reviews itineraries before publication.',
            },
        ],
        cta: 'Continue',
    },
    {
        key: 'how',
        bg: 'white' as const,
        icon: 'map' as IoniconName,
        title: 'How does it work?',
        subtitle: 'You create, VAMO reviews and travelers buy.',
        steps: [
            {
                icon: 'create-outline' as IoniconName,
                num: 1,
                title: 'Create itinerary',
                text: 'Fill in the destination, modules, photos, costs and real tips.',
            },
            {
                icon: 'search-outline' as IoniconName,
                num: 2,
                title: 'Submit for review',
                text: 'VAMO reviews the quality and authenticity of the content.',
            },
            {
                icon: 'storefront-outline' as IoniconName,
                num: 3,
                title: 'Publish and sell',
                text: 'Once approved, your itinerary appears for travelers to buy.',
            },
            {
                icon: 'wallet-outline' as IoniconName,
                num: 4,
                title: 'Get paid',
                text: `You set the price. You keep ${CREATOR_SHARE_PERCENT}% of every sale and VAMO keeps ${PLATFORM_COMMISSION_PERCENT}%. Travelers pay exactly your price, and you are paid to your bank through Stripe. See "How you get paid" in the Creator Portal.`,
            },
        ],
        cta: 'Continue',
    },
    {
        key: 'ready',
        bg: 'gradient' as const,
        icon: 'rocket' as IoniconName,
        title: 'Ready to create\nyour first itinerary?',
        subtitle:
            'Put care into the details, photos and costs. Complete itineraries are more likely to be approved and featured.',
        tip: 'Itineraries scoring above 80% tend to get more visibility in the app.',
        cta: 'Create my first itinerary',
        ctaSecondary: 'Not now',
    },
];

export default function BecomeCreatorScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { isAuthenticated, isLoading } = useAuth();
    const [currentIndex, setCurrentIndex] = useState(0);

    const fadeAnim = useRef(new Animated.Value(1)).current;
    const slideYAnim = useRef(new Animated.Value(0)).current;

    const animateTransition = useCallback(
        (toIndex: number) => {
            Animated.parallel([
                Animated.timing(fadeAnim, { toValue: 0, duration: 140, useNativeDriver: true }),
                Animated.timing(slideYAnim, { toValue: -12, duration: 140, useNativeDriver: true }),
            ]).start(() => {
                setCurrentIndex(toIndex);
                slideYAnim.setValue(16);
                Animated.parallel([
                    Animated.timing(fadeAnim, { toValue: 1, duration: 260, useNativeDriver: true }),
                    Animated.timing(slideYAnim, { toValue: 0, duration: 260, useNativeDriver: true }),
                ]).start();
            });
        },
        [fadeAnim, slideYAnim],
    );

    const goToNext = useCallback(() => {
        haptics.light();
        if (currentIndex < SLIDES.length - 1) {
            animateTransition(currentIndex + 1);
        } else {
            router.replace('/new-itinerary');
        }
    }, [currentIndex, animateTransition, router]);

    const handleSkip = useCallback(() => {
        haptics.light();
        safeBack(router, '/(tabs)/profile');
    }, [router]);

    const handleClose = useCallback(() => {
        haptics.light();
        safeBack(router, '/(tabs)/profile');
    }, [router]);

    const slide = SLIDES[currentIndex];
    return (
        <Page onBack={handleClose} narrow>
            {isLoading ? (
                <Loading label="Loading…" />
            ) : !isAuthenticated ? (
                <Blank
                    icon="LockKeyhole"
                    title="Sign in to create itineraries"
                    text="Your account protects your drafts, submissions for review, sales and creator revenue."
                    action="Sign in"
                    onPress={() => router.replace({ pathname: '/login', params: { next: '/become-creator' } })}
                />
            ) : (
                <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideYAnim }] }}>
                    <Head
                        title={slide.title}
                        eyebrow={'Become a creator · ' + (currentIndex + 1) + ' of ' + SLIDES.length}
                    />
                    <Box>
                        <P>{slide.subtitle}</P>
                        {slide.checks?.map((text) => (
                            <Perk key={text}>{text}</Perk>
                        ))}
                        {slide.benefits?.map((item) => (
                            <LinkRow key={item.title} title={item.title} sub={item.text} />
                        ))}
                        {slide.steps?.map((item) => (
                            <LinkRow key={item.num} title={item.num + '. ' + item.title} sub={item.text} />
                        ))}
                        {slide.tip && <P>{slide.tip}</P>}
                        <Actions>
                            <Btn label={slide.cta} onPress={goToNext} />
                            <Btn soft label={slide.ctaSecondary || 'Skip'} onPress={handleSkip} />
                        </Actions>
                    </Box>
                </Animated.View>
            )}
        </Page>
    );
}
