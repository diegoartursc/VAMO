import { Platform } from 'react-native';

/**
 * No site, texto sem fontFamily cai na fonte do sistema do React Native Web.
 * O V6 usa DM Sans em tudo: aqui a regra base do Text e do TextInput passa a
 * apontar para ela. Quem declara a própria fonte (títulos, ícones) não muda.
 */
export function applyWebBaseFont() {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    for (const sheet of Array.from(document.styleSheets)) {
        let rules: CSSRuleList;
        try { rules = sheet.cssRules; } catch { continue; }
        setBaseFont(rules);
    }
}

function setBaseFont(rules: CSSRuleList) {
    for (const rule of Array.from(rules)) {
        const nested = (rule as CSSMediaRule).cssRules;
        const style = (rule as CSSStyleRule).style;
        if (style?.fontFamily && /-apple-system|^System|^14px System/.test(style.fontFamily) && /^\.css-/.test((rule as CSSStyleRule).selectorText ?? '')) {
            style.fontFamily = 'VamoSans, system-ui, -apple-system, sans-serif';
        } else if (nested?.length) {
            setBaseFont(nested);
        }
    }
}
