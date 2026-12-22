import { useWindowDimensions } from 'react-native';
import { WIDE_BREAKPOINT } from '../layout/breakpoints';

/** true quando a janela tem pelo menos WIDE_BREAKPOINT (900px). Reage a resize. */
export function useIsDesktop(): boolean {
    const { width } = useWindowDimensions();
    return width >= WIDE_BREAKPOINT;
}
