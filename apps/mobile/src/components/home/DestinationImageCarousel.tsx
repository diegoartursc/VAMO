import React, { useEffect, useRef, useState } from 'react';
import { View, Image, Animated, StyleSheet, Platform, type ImageStyle } from 'react-native';

interface DestinationImageCarouselProps {
    images: string[];
    style?: ImageStyle;
    interval?: number; // ms between transitions
}

/**
 * Crossfade carousel for destination cards.
 * Pre-loads the next image before transitioning.
 * Falls back gracefully if fewer than 2 images.
 */
export function DestinationImageCarousel({
    images,
    style,
    interval = 4000,
}: DestinationImageCarouselProps) {
    const validImages = images.filter(Boolean);
    const [currentIndex, setCurrentIndex] = useState(0);
    const fadeAnim = useRef(new Animated.Value(1)).current;
    const nextFadeAnim = useRef(new Animated.Value(0)).current;

    const nextIndex = (currentIndex + 1) % validImages.length;

    useEffect(() => {
        if (validImages.length < 2) return;
        // Prefetch the upcoming image
        Image.prefetch(validImages[nextIndex]).catch(() => {});

        let animation: Animated.CompositeAnimation | undefined;
        const timer = setInterval(() => {
            // Crossfade: current out, next in
            animation = Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 0,
                    duration: 800,
                    useNativeDriver: true,
                }),
                Animated.timing(nextFadeAnim, {
                    toValue: 1,
                    duration: 800,
                    useNativeDriver: true,
                }),
            ]);
            animation.start(({ finished }) => {
                if (!finished) return;
                // Snap: make next the current
                setCurrentIndex(prev => (prev + 1) % validImages.length);
                fadeAnim.setValue(1);
                nextFadeAnim.setValue(0);
            });
        }, interval);

        return () => {
            clearInterval(timer);
            animation?.stop();
        };
    }, [currentIndex, validImages.length]);

    if (!validImages.length) return null;
    if (validImages.length <= 1) {
        return (
            <Image
                source={{ uri: validImages[0] }}
                style={[
                    StyleSheet.absoluteFillObject,
                    style,
                    Platform.OS === 'web' ? ({ objectFit: 'cover' as any }) : {},
                ]}
                resizeMode="cover"
            />
        );
    }

    // Garante cover também no web (RN Web nem sempre respeita resizeMode em Animated.Image)
    const webObjectFit = Platform.OS === 'web' ? ({ objectFit: 'cover' as any }) : {};

    return (
        <View style={StyleSheet.absoluteFillObject}>
            {/* Current image */}
            <Animated.Image
                source={{ uri: validImages[currentIndex % validImages.length] }}
                style={[StyleSheet.absoluteFillObject, style, webObjectFit, { opacity: fadeAnim }]}
                resizeMode="cover"
            />
            {/* Next image (fading in underneath) */}
            <Animated.Image
                source={{ uri: validImages[nextIndex] }}
                style={[StyleSheet.absoluteFillObject, style, webObjectFit, { opacity: nextFadeAnim }]}
                resizeMode="cover"
            />
        </View>
    );
}
