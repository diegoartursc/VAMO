/**
 * Peças do layout V6 (protótipo codex/vamo-v6, pasta prototypes/vamo-v6).
 *
 * Os números vêm do CSS original. Cada peça cita a classe de origem: antes de
 * mudar uma medida aqui, compare com style.css, journey.css, edition.css e
 * travel.css daquele branch.
 */
import React, { ReactNode, forwardRef } from 'react';
import {
    Image, ImageSourcePropType, Modal, Platform, ScrollView, StyleProp, StyleSheet, Text, TextInput,
    TextInputProps, TextStyle, TouchableOpacity, View, ViewStyle, useWindowDimensions, ActivityIndicator,
    RefreshControlProps,
} from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
    ArrowLeft, ArrowRight, ArrowUpRight, Backpack, BadgeCheck, Bell, BookOpen, CalendarDays, Camera, Check,
    ChevronLeft, ChevronRight, Clock, Compass, Heart, LockKeyhole, Map, MapPin, Search, ShieldCheck, ShoppingCart,
    SlidersHorizontal, Star, UserRound, Utensils, X,
} from 'lucide-react-native';
import VamoLogo from '../common/VamoLogo';
import { hover } from '../../utils/hover';
import { safeBack } from '../../utils/navigation';
import { getSection, SECTION_NAMES } from '../../utils/navSections';
import { isDesktopWidth } from '../../hooks/useDesktop';

// ─── Cores e medidas ──────────────────────────────────────────
export const C = {
    paper: '#fbfaf6', ink: '#102e37', green: '#006e65', line: '#d8dfda', mint: '#c0efdc',
    accent: '#adf3de', header: '#10343c', soft: '#e5eee7', softInk: '#184443', muted: '#596d70',
    body: '#455e60', chosen: '#dfede6', step: '#e7efea', dark: '#113943', bar: '#7fe1cc', heart: '#c75044',
} as const;

export const SANS = 'VamoSans';
export const DISPLAY = 'VamoDisplay';

const clamp = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));

/** Pontos de quebra do protótipo: 760 (celular), 850 (colunas empilhadas), 1040 (grade). */
export function useV6() {
    const { width: w, height } = useWindowDimensions();
    const mobile = w <= 760;
    return {
        w, height, mobile,
        stacked: w <= 850,
        /** Com o menu no topo (o do app), o cabeçalho da página não se repete. */
        topMenu: isDesktopWidth(w),
        pad: mobile ? w * 0.05 : Math.max(w * 0.056, (w - 1370) / 2),
        clamp: (min: number, vw: number, max: number) => clamp(min, (w * vw) / 100, max),
    };
}

// ─── Ícones (Lucide, traço 1.7, como no assets.js) ────────────
const ICONS = {
    ArrowLeft, ArrowRight, ArrowUpRight, Backpack, BadgeCheck, Bell, BookOpen, CalendarDays, Camera, Check,
    ChevronLeft, ChevronRight, Clock, Compass, Heart, LockKeyhole, Map, MapPin, Search, ShieldCheck, ShoppingCart,
    SlidersHorizontal, Star, UserRound, Utensils, X,
};
export type V6Icon = keyof typeof ICONS;

export function Ic({ name, size = 20, color = C.ink, fill = 'none' }: { name: V6Icon; size?: number; color?: string; fill?: string }) {
    const Glyph = ICONS[name];
    return <Glyph size={size} color={color} fill={fill} strokeWidth={1.7} />;
}

// ─── Texto ────────────────────────────────────────────────────
type TextProps = { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number; onPress?: () => void };

const heading = (size: number, line: number): TextStyle => ({
    fontFamily: DISPLAY, fontWeight: '400', fontSize: size, lineHeight: Math.round(size * line),
    letterSpacing: size * -0.038, color: C.ink,
});

/** #page h2 */
export function H2({ children, style, ...rest }: TextProps) {
    const { mobile, clamp: c } = useV6();
    return (
        <Text accessibilityRole="header" style={[heading(mobile ? 39 : c(42, 5, 72), 1.02), { marginBottom: 22 }, style]} {...rest}>
            {children}
        </Text>
    );
}

/** #page h3 */
export function H3({ children, style, first, ...rest }: TextProps & { first?: boolean }) {
    const { clamp: c } = useV6();
    return (
        <Text
            accessibilityRole="header"
            style={[heading(c(30, 3, 44), 1.1), { marginTop: first ? 0 : 24, marginBottom: 16 }, style]}
            {...rest}
        >
            {children}
        </Text>
    );
}

/** #page p */
export function P({ children, style, ...rest }: TextProps) {
    const { mobile } = useV6();
    const size = mobile ? 15 : 16;
    return (
        <Text style={[{ fontFamily: SANS, fontSize: size, lineHeight: size * 1.6, color: C.body, marginVertical: 16, maxWidth: 620 }, style]} {...rest}>
            {children}
        </Text>
    );
}

/** Texto comum do body: DM Sans 15. */
export function T({ children, style, ...rest }: TextProps) {
    return <Text style={[styles.text, style]} {...rest}>{children}</Text>;
}

/** small */
export function Small({ children, style, ...rest }: TextProps) {
    const { mobile } = useV6();
    return <Text style={[styles.text, { fontSize: mobile ? 12 : 14, color: C.muted, marginTop: 4 }, style]} {...rest}>{children}</Text>;
}

export function Eyebrow({ children, style }: TextProps) {
    return <Text style={[styles.eyebrow, style]}>{children}</Text>;
}

/** head(título, etiqueta) */
export function Head({ title, eyebrow, titleStyle }: { title: ReactNode; eyebrow?: string; titleStyle?: StyleProp<TextStyle> }) {
    return (
        <>
            {!!eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
            <H2 style={titleStyle}>{title}</H2>
        </>
    );
}

// ─── Botões e linhas ──────────────────────────────────────────
export function Btn({ label, onPress, soft, light, icon, iconAfter, disabled, loading, style, accessibilityLabel }: {
    label: string; onPress?: () => void; soft?: boolean;
    /** Branco, usado sobre foto (.feature .btn). */
    light?: boolean;
    icon?: V6Icon; iconAfter?: V6Icon; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
    const { mobile } = useV6();
    const color = light ? C.ink : soft ? C.softInk : '#fff';
    return (
        <TouchableOpacity
            {...hover('button')}
            style={[
                styles.btn, { paddingHorizontal: mobile ? 15 : 19 },
                soft && { backgroundColor: C.soft }, light && { backgroundColor: '#fff' },
                (disabled || loading) && { opacity: 0.55 }, style,
            ]}
            onPress={onPress}
            disabled={disabled || loading}
            accessibilityRole="button"
            accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
            accessibilityLabel={accessibilityLabel ?? label}
        >
            {loading ? <ActivityIndicator size="small" color={color} /> : (
                <>
                    {icon && <Ic name={icon} color={color} />}
                    <Text style={[styles.btnText, { color }]}>{label}</Text>
                    {iconAfter && <Ic name={iconAfter} color={color} />}
                </>
            )}
        </TouchableOpacity>
    );
}

export function Actions({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
    return <View style={[styles.actions, style]}>{children}</View>;
}

/** .linkrow */
export function LinkRow({ title, sub, image, right, onPress, last, titleStyle, accessibilityLabel, leading }: {
    title: ReactNode; sub?: ReactNode; image?: ImageSourcePropType | string | null; right?: ReactNode; onPress?: () => void;
    last?: boolean; titleStyle?: StyleProp<TextStyle>; accessibilityLabel?: string; leading?: ReactNode;
}) {
    const { mobile } = useV6();
    return (
        <TouchableOpacity
            style={[styles.linkrow, last && { borderBottomWidth: 0 }]}
            onPress={onPress}
            disabled={!onPress}
            accessibilityRole="link"
            accessibilityLabel={accessibilityLabel}
        >
            {leading}
            {image != null && (
                <Image
                    source={typeof image === 'string' ? { uri: image } : image}
                    style={{ width: mobile ? 58 : 76, height: mobile ? 56 : 68, borderRadius: 9, backgroundColor: '#ceddd7' }}
                />
            )}
            <View style={styles.fill}>
                <Text style={[styles.text, titleStyle]}>{title}</Text>
                {!!sub && <Small>{sub}</Small>}
            </View>
            {typeof right === 'string' ? <T>{right}</T> : right}
            {!!onPress && <Ic name="ChevronRight" />}
        </TouchableOpacity>
    );
}

/** details/summary */
export function Fold({ title, children, open: initial = false }: { title: ReactNode; children: ReactNode; open?: boolean }) {
    const [open, setOpen] = React.useState(initial);
    return (
        <View style={styles.fold}>
            <TouchableOpacity
                style={styles.summary}
                onPress={() => setOpen(!open)}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
            >
                <Text style={[styles.text, { fontSize: 11, width: 11 }]}>{open ? '▼' : '▶'}</Text>
                <Text style={[styles.text, styles.fill]}>{title}</Text>
            </TouchableOpacity>
            {open && (typeof children === 'string' ? <P style={{ marginTop: 0 }}>{children}</P> : <View style={{ paddingBottom: 16 }}>{children}</View>)}
        </View>
    );
}

// ─── Blocos ───────────────────────────────────────────────────
/** .panel */
export function Box({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
    const { clamp: c } = useV6();
    return <View style={[styles.panel, { padding: c(18, 2, 32) }, style]}>{children}</View>;
}

/** .split: conteúdo à esquerda, resumo à direita (empilha até 850px). */
export function Split({ left, right, rightFirst }: { left: ReactNode; right: ReactNode; rightFirst?: boolean }) {
    const { stacked, w } = useV6();
    if (stacked) {
        return <View style={{ gap: 14 }}>{rightFirst ? <>{right}{left}</> : <>{left}{right}</>}</View>;
    }
    return (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: w * 0.05 }}>
            <View style={{ flex: 1.6, minWidth: 0 }}>{left}</View>
            {/* .summary: acompanha a rolagem. */}
            <View style={{ flex: 1, minWidth: 300, alignSelf: 'stretch' }}>
                <View style={web({ position: 'sticky', top: 20 })}>{right}</View>
            </View>
        </View>
    );
}

/** .perk: item com o "certo" verde. */
export function Perk({ children }: { children: ReactNode }) {
    return (
        <View style={styles.perk}>
            <Ic name="Check" color={C.green} />
            <Text style={[styles.text, styles.fill, { lineHeight: 22 }]}>{children}</Text>
        </View>
    );
}

/** .gallery: uma foto grande e duas menores. */
export function Gallery({ photos, onOpen }: { photos: string[]; onOpen: (index: number) => void }) {
    const { mobile, clamp: c } = useV6();
    const row = mobile ? 108 : c(130, 16, 245);
    const cell = (index: number, height: number) => (
        <TouchableOpacity
            key={photos[index]}
            style={[styles.galleryCell, { height }]}
            onPress={() => onOpen(index)}
            accessibilityRole="button"
            accessibilityLabel={`Photo ${index + 1}`}
        >
            {index === 0 && (
                <Image accessible={false} source={{ uri: photos[index] }} style={[StyleSheet.absoluteFill, { opacity: 0.55 }]} blurRadius={22} resizeMode="cover" />
            )}
            <Image source={{ uri: photos[index] }} style={{ width: '100%', height: '100%' }} resizeMode={index === 0 ? 'contain' : 'cover'} />
        </TouchableOpacity>
    );
    if (!photos.length) return null;
    const side = photos.slice(1, 3);
    return (
        <View style={{ flexDirection: 'row', gap: 9, marginBottom: 26 }}>
            <View style={{ flex: 2 }}>{cell(0, row * 2 + 9)}</View>
            {side.length > 0 && (
                <View style={{ flex: 1, gap: 9 }}>
                    {side.map((_, i) => cell(i + 1, side.length === 1 ? row * 2 + 9 : row))}
                </View>
            )}
        </View>
    );
}

/** .metrics: três números lado a lado. */
export function Metrics({ items }: { items: Array<[string | number, string]> }) {
    const { mobile, clamp: c } = useV6();
    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: mobile ? 6 : 16, marginBottom: 18 }}>
            {items.map(([value, label]) => (
                <Box key={label} style={[{ flex: 1, minWidth: mobile ? 76 : 120, marginBottom: 0 }, mobile ? { paddingVertical: 12, paddingHorizontal: 8 } : { padding: c(18, 2, 32) }]}>
                    <Text style={{ fontFamily: DISPLAY, fontSize: mobile ? 24 : 36, color: C.ink }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
                    <Text style={[styles.text, { fontSize: mobile ? 11 : 14, color: C.muted, marginTop: 4 }]}>{label}</Text>
                </Box>
            ))}
        </View>
    );
}

/** .feature: capa com foto e título em branco. */
export function Feature({ image, title, eyebrow, children }: {
    image?: ImageSourcePropType | string | null; title: ReactNode; eyebrow?: string; children?: ReactNode;
}) {
    const { mobile, stacked } = useV6();
    return (
        <View style={[styles.feature, { minHeight: mobile ? 258 : 325, padding: stacked ? 20 : 32 }]}>
            {image != null && (
                <Image source={typeof image === 'string' ? { uri: image } : image} style={StyleSheet.absoluteFill as any} resizeMode="cover" />
            )}
            <LinearGradient colors={['rgba(6,31,45,0)', 'rgba(6,31,45,.9)']} locations={[0.1, 1]} style={StyleSheet.absoluteFill} />
            {!!eyebrow && <Eyebrow style={{ color: C.mint }}>{eyebrow}</Eyebrow>}
            <H2 style={{ color: '#fff', marginBottom: 8 }}>{title}</H2>
            {children}
        </View>
    );
}

/** .story: texto de um lado, foto do outro. */
export function Story({ image, imageFirst, children }: { image: ImageSourcePropType; imageFirst?: boolean; children: ReactNode }) {
    const { stacked, w } = useV6();
    const photo = (
        <View style={stacked ? { width: '100%' } : { flex: 1 }}>
            <Image source={image} style={{ width: '100%', height: stacked ? 200 : 360, borderRadius: 18 }} resizeMode="cover" />
        </View>
    );
    const text = <View style={stacked ? { width: '100%' } : { flex: 1 }}>{children}</View>;
    return (
        <View style={[{ marginVertical: 45 }, stacked ? { gap: 14 } : { flexDirection: 'row', alignItems: 'center', gap: w * 0.05 }]}>
            {imageFirst ? <>{photo}{text}</> : <>{text}{photo}</>}
        </View>
    );
}

/** .blank: lista vazia. */
export function Blank({ icon, title, text, action, onPress }: { icon: V6Icon; title: string; text: string; action?: string; onPress?: () => void }) {
    return (
        <View style={styles.blank}>
            <Ic name={icon} />
            <Text accessibilityRole="header" style={[heading(36, 1.1), { textAlign: 'center', marginRight: 24 }]}>{title}</Text>
            <T style={{ textAlign: 'center', marginVertical: 15 }}>{text}</T>
            {!!action && <Btn label={action} onPress={onPress} style={{ alignSelf: 'center', paddingHorizontal: 19 }} />}
        </View>
    );
}

/** label + input */
export const Field = forwardRef<TextInput, TextInputProps & { label: string; error?: string | null; hint?: string; trailing?: ReactNode }>(
    function Field({ label, error, hint, trailing, style, ...input }, ref) {
        return (
            <View style={{ marginVertical: 16 }}>
                <Text style={[styles.text, { fontSize: 14 }]}>{label}</Text>
                <View style={{ justifyContent: 'center' }}>
                    <TextInput
                        ref={ref}
                        accessibilityLabel={label}
                        placeholderTextColor="#6b7f82"
                        style={[styles.input, input.multiline && { minHeight: 98, textAlignVertical: 'top' }, !!error && { borderColor: C.heart }, trailing ? { paddingRight: 48 } : null, style]}
                        {...input}
                    />
                    {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
                </View>
                {!!error && <Text style={[styles.text, { color: '#a83a2f', fontSize: 13, marginTop: 6 }]}>{error}</Text>}
                {!error && !!hint && <Small>{hint}</Small>}
            </View>
        );
    },
);

export function Loading({ label }: { label?: string }) {
    return (
        <View style={styles.blank}>
            <ActivityIndicator color={C.green} />
            {!!label && <T style={{ marginTop: 12, color: C.muted }}>{label}</T>}
        </View>
    );
}

// ─── Janela (dialog) ──────────────────────────────────────────
/** dialog: centralizada no computador; `sheet` sobe do rodapé no celular. */
export function Dialog({ visible, onClose, children, sheet }: { visible: boolean; onClose: () => void; children: ReactNode; sheet?: boolean }) {
    const { w, height, mobile } = useV6();
    const bottom = sheet && mobile;
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={[styles.backdrop, bottom && { justifyContent: 'flex-end' }]}>
                <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityLabel="Close" />
                <View
                    accessibilityViewIsModal
                    style={[styles.dialog, bottom
                        ? { width: '100%', maxHeight: height * 0.91, borderRadius: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24 }
                        : { width: Math.min(490, w * 0.93), maxHeight: height * 0.9 }]}
                >
                    {bottom && <View style={styles.handle} />}
                    <ScrollView
                        contentContainerStyle={bottom ? { paddingTop: 28, paddingHorizontal: 22, paddingBottom: 20 } : { paddingTop: 36, paddingHorizontal: 28, paddingBottom: 26 }}
                        keyboardShouldPersistTaps="handled"
                    >
                        {children}
                    </ScrollView>
                    <TouchableOpacity style={styles.close} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
                        <Ic name="X" />
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
}

/** dialog h3 */
export function DialogTitle({ children, style }: TextProps) {
    return <Text accessibilityRole="header" style={[heading(36, 1.1), { marginRight: 24 }, style]}>{children}</Text>;
}

/** .sheet button */
export function SheetOption({ icon, title, sub, onPress }: { icon: V6Icon; title: string; sub: string; onPress: () => void }) {
    return (
        <TouchableOpacity style={styles.option} onPress={onPress} accessibilityRole="button" accessibilityLabel={title}>
            <Ic name={icon} color={C.green} />
            <View style={styles.fill}>
                <Text style={[styles.text, { fontWeight: '600' }]}>{title}</Text>
                <Text style={[styles.text, { color: '#52716c', marginTop: 3, fontSize: 13, lineHeight: 19 }]}>{sub}</Text>
            </View>
            <Ic name="ChevronRight" color={C.green} />
        </TouchableOpacity>
    );
}

// ─── Página ───────────────────────────────────────────────────
/** Faixa do topo no celular: logo e sino (body.inner header). */
export function MobileHeader({ height = 72, transparent }: { height?: number; transparent?: boolean }) {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { pad, topMenu } = useV6();
    if (topMenu) return null;
    return (
        <View style={[styles.header, { height: height + insets.top, paddingTop: insets.top, paddingHorizontal: transparent ? 0 : pad }, transparent && { backgroundColor: 'transparent' }]}>
            <TouchableOpacity onPress={() => router.push('/')} accessibilityRole="link" accessibilityLabel="VAMO home">
                <VamoLogo size={98} />
            </TouchableOpacity>
            <TouchableOpacity
                style={styles.bell}
                onPress={() => router.push('/account/notifications')}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
            >
                <Ic name="Bell" color="#fff" />
            </TouchableOpacity>
        </View>
    );
}

export function Crumb({ onBack, fallback, section }: { onBack?: () => void; fallback?: string; section?: string }) {
    const router = useRouter();
    const pathname = usePathname();
    const { mobile } = useV6();
    const size = { fontSize: mobile ? 12 : 14 };
    return (
        <View style={[styles.crumb, { marginBottom: mobile ? 8 : 14 }]}>
            <TouchableOpacity style={styles.crumbBack} onPress={onBack ?? (() => safeBack(router, fallback))} accessibilityRole="button" accessibilityLabel="Back">
                <Ic name="ArrowLeft" color={C.green} />
                <Text style={[styles.text, size, { color: C.green }]}>Back</Text>
            </TouchableOpacity>
            <Text style={[styles.text, size, { color: '#526a6e' }]}>{section ?? SECTION_NAMES[getSection(pathname)]}</Text>
        </View>
    );
}

/** #page: rolagem, faixa do topo no celular, "Back" e margens laterais. */
export const Page = forwardRef<ScrollView, {
    children: ReactNode; crumb?: boolean; onBack?: () => void; fallback?: string; section?: string; headerHeight?: number;
    narrow?: boolean; refreshControl?: React.ReactElement<RefreshControlProps>; stickyHeaderIndices?: number[]; overlay?: ReactNode;
    contentStyle?: StyleProp<ViewStyle>;
}>(function Page({ children, crumb = true, onBack, fallback, section, headerHeight, narrow, refreshControl, overlay, contentStyle }, ref) {
    const { pad, mobile } = useV6();
    return (
        <View style={styles.page}>
            <ScrollView ref={ref} style={styles.fill} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" refreshControl={refreshControl}>
                <MobileHeader height={headerHeight} />
                <View style={[{ paddingTop: crumb ? (mobile ? 19 : 25) : mobile ? 26 : 38, paddingHorizontal: pad, paddingBottom: 80 }, contentStyle]}>
                    {crumb && <Crumb onBack={onBack} fallback={fallback} section={section} />}
                    {narrow ? <View style={{ width: '100%', maxWidth: 740, alignSelf: 'center' }}>{children}</View> : children}
                </View>
            </ScrollView>
            {overlay}
        </View>
    );
});

/** .row: título à esquerda, ação verde à direita (listas e home). */
export function ListHead({ title, action, icon = 'ArrowRight', iconFirst, onPress }: {
    title: string; action?: string; icon?: V6Icon; iconFirst?: boolean; onPress?: () => void;
}) {
    const { mobile, w, clamp: c } = useV6();
    const glyph = <Ic name={icon} color={C.green} />;
    return (
        <View style={[styles.listHead, { marginBottom: mobile ? 16 : 24 }]}>
            <Text accessibilityRole="header" style={[heading(mobile ? w * 0.08 : c(38, 3.5, 60), 1.1), { flexShrink: 1 }]}>{title}</Text>
            {!!action && (
                <TouchableOpacity style={[styles.listAction, { gap: mobile ? 4 : 8 }]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${action}: ${title}`}>
                    {iconFirst && glyph}
                    <Text style={[styles.text, { color: C.green, fontSize: mobile ? 13 : 15 }]}>{action}</Text>
                    {!iconFirst && glyph}
                </TouchableOpacity>
            )}
        </View>
    );
}

/** footer */
export function TrustLine() {
    const { mobile } = useV6();
    const text = [styles.text, { fontSize: mobile ? 11 : 13, color: '#506061' }];
    return (
        <View style={styles.trust}>
            <Ic name="BadgeCheck" color="#506061" />
            <Text style={text}>Verified itineraries</Text>
            <View style={{ width: 6 }} />
            <Ic name="ShieldCheck" color="#506061" />
            <Text style={text}>Secure checkout</Text>
        </View>
    );
}

const web = (style: object) => (Platform.OS === 'web' ? style : {}) as ViewStyle;

export const styles = StyleSheet.create({
    fill: { flex: 1, minWidth: 0 },
    page: { flex: 1, backgroundColor: C.paper },
    text: { fontFamily: SANS, fontSize: 15, color: C.ink },
    eyebrow: { fontFamily: SANS, fontSize: 12, letterSpacing: 1.56, color: C.green, textTransform: 'uppercase', marginBottom: 14 },
    btn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'flex-start',
        borderRadius: 32, paddingVertical: 12, minHeight: 44, backgroundColor: C.green,
    },
    btnText: { fontFamily: SANS, fontSize: 14, textAlign: 'center' },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 9, marginVertical: 18 },
    linkrow: {
        flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%', minHeight: 54, paddingVertical: 16,
        borderBottomWidth: 1, borderBottomColor: C.line,
    },
    fold: { borderBottomWidth: 1, borderBottomColor: C.line },
    summary: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 18, minHeight: 44 },
    panel: {
        backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 16, marginBottom: 18,
        ...web({ boxShadow: '0 4px 16px #0a302807' }),
    },
    perk: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    galleryCell: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#ceddd7' },
    feature: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#153638', justifyContent: 'flex-end', marginBottom: 26 },
    blank: { width: '100%', alignItems: 'center', marginTop: 28, marginBottom: 50 },
    input: {
        width: '100%', paddingVertical: 13, paddingHorizontal: 14, marginTop: 7, backgroundColor: '#fff',
        borderWidth: 1, borderColor: '#baccc7', borderRadius: 11, fontFamily: SANS, fontSize: 16, color: C.ink,
    },
    trailing: { position: 'absolute', right: 6, top: 7, bottom: 0, justifyContent: 'center' },
    backdrop: { flex: 1, backgroundColor: '#071f2c99', alignItems: 'center', justifyContent: 'center', ...web({ backdropFilter: 'blur(3px)' }) },
    dialog: { backgroundColor: C.paper, borderRadius: 16, overflow: 'hidden' },
    handle: { position: 'absolute', top: 9, alignSelf: 'center', width: '10%', height: 4, borderRadius: 4, backgroundColor: '#bacac6', zIndex: 1 },
    close: {
        position: 'absolute', top: 14, right: 14, width: 36, height: 44, borderRadius: 32, backgroundColor: '#fffffff5',
        alignItems: 'center', justifyContent: 'center',
    },
    option: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, paddingHorizontal: 2, borderBottomWidth: 1, borderBottomColor: C.line },
    header: { backgroundColor: C.header, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    bell: { width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
    crumb: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 18 },
    crumbBack: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
    listHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
    listAction: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
    trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
