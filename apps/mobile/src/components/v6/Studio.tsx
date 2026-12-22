import React from 'react';
import { View, ScrollView, TouchableOpacity, Text } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { C, SANS, Head, MobileHeader, Crumb, useV6, Small, Btn } from './index';
import { useAuth } from '../../contexts/AuthContext';

// screens.js groups.studio and style.css .desk
const links = [
    ['/created-itineraries', 'Creator studio'],
    ['/new-itinerary', 'New itinerary'],
    ['/creator-sales', 'Sales'],
    ['/creator-earnings', 'Earnings'],
    ['/creator-reviews', 'Reviews'],
    ['/creator-questions', 'Questions'],
    ['/creator-settings', 'Settings'],
] as const;
export function Studio({ children }: { children: React.ReactNode }) {
    const { stacked, pad, w } = useV6();
    const path = usePathname();
    const router = useRouter();
    const { isAuthenticated } = useAuth();
    const sidebar = React.useRef<ScrollView>(null);
    const menu = links.map(([href, label]) => {
        const active = path === href;
        return (
            <TouchableOpacity
                key={href}
                onLayout={
                    active && stacked
                        ? (event) => {
                              const x = event.nativeEvent.layout.x;
                              requestAnimationFrame(() =>
                                  sidebar.current?.scrollTo({ x: Math.max(0, x - 20), animated: false }),
                              );
                          }
                        : undefined
                }
                accessibilityRole="link"
                accessibilityState={{ selected: active }}
                disabled={active}
                onPress={() => router.push(href)}
                style={{
                    paddingHorizontal: 12,
                    paddingVertical: 13,
                    backgroundColor: active ? C.chosen : 'transparent',
                    borderRadius: 10,
                }}
            >
                <Text
                    style={{
                        fontFamily: SANS,
                        fontSize: 15,
                        color: active ? '#00584f' : C.ink,
                        fontWeight: active ? '600' : '400',
                    }}
                >
                    {label}
                </Text>
            </TouchableOpacity>
        );
    });
    return (
        <View style={{ backgroundColor: C.paper, flex: 1 }}>
            <MobileHeader height={54} />
            <View
                style={{
                    flex: 1,
                    flexDirection: stacked ? 'column' : 'row',
                    paddingHorizontal: pad,
                    paddingTop: stacked ? 10 : 25,
                    gap: stacked ? 14 : w * 0.04,
                }}
            >
                {isAuthenticated && (
                    <ScrollView
                        ref={sidebar}
                        horizontal={stacked}
                        showsHorizontalScrollIndicator={false}
                        style={{ flexGrow: 0, flexShrink: 0, width: stacked ? '100%' : 200 }}
                        contentContainerStyle={{ gap: stacked ? 18 : 2 }}
                    >
                        {menu}
                    </ScrollView>
                )}
                <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
            </View>
        </View>
    );
}

export function StudioHeading({
    title,
    subtitle,
    onBack,
    onNew,
}: {
    title: string;
    subtitle?: string;
    onBack: () => void;
    onNew?: () => void;
}) {
    const { mobile } = useV6();
    return (
        <View style={{ backgroundColor: C.paper, paddingBottom: 12 }}>
            <Crumb onBack={onBack} section="Creator studio" />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}>
                    <Head
                        title={title}
                        titleStyle={{ fontSize: mobile ? 39 : 46, lineHeight: mobile ? 42 : 50, marginBottom: 0 }}
                    />
                    {subtitle && <Small>{subtitle}</Small>}
                </View>
                {onNew && <Btn label="+ New" accessibilityLabel="Create itinerary" onPress={onNew} />}
            </View>
        </View>
    );
}
