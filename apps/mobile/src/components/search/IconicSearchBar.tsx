import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../theme/theme';
import { Icon } from '../common/Icons';

interface IconicSearchBarProps {
    placeholder: string;
    onPress?: () => void;
    overlapsHero?: boolean;
}

export function IconicSearchBar({ placeholder, onPress, overlapsHero = false }: IconicSearchBarProps) {
    return (
        <TouchableOpacity
            style={[
                styles.container,
                overlapsHero ? styles.overlapsHero : styles.standardPosition,
            ]}
            onPress={onPress}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel={placeholder}
        >
            <View style={styles.inner}>
                <View style={styles.searchIconWrap}>
                    <Icon name="search" size={18} color={theme.colors.primary} strokeWidth={2.2} />
                </View>

                <Text style={styles.placeholder} numberOfLines={1}>
                    {placeholder}
                </Text>

                <LinearGradient
                    colors={[theme.colors.primary, theme.colors.secondary]}
                    style={styles.ctaButton}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <Icon name="filter" size={16} color="#FFFFFF" strokeWidth={2.2} />
                </LinearGradient>
            </View>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    container: {
        width: '100%',
        maxWidth: 680,
        alignSelf: 'center',
        borderRadius: 32,
        ...theme.shadows.large,
        zIndex: 10,
        ...Platform.select({ web: { cursor: 'pointer' } as object, default: {} }),
    },
    overlapsHero: {
        marginTop: -30,
    },
    standardPosition: {
        marginTop: 0,
        marginBottom: 4,
    },
    inner: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 18,
        paddingRight: 7,
        paddingVertical: 7,
        borderRadius: 32,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    searchIconWrap: {
        marginRight: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    placeholder: {
        flex: 1,
        fontFamily: theme.typography.fontFamily.sans,
        fontSize: 15.5,
        fontWeight: '500',
        color: theme.colors.text.secondary,
    },
    ctaButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
