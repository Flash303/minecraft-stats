import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useMediaQuery } from '@/core/hooks/useMediaQuery';

/** `lock` is missing from the DOM typings and from iOS. */
type LockableOrientation = ScreenOrientation & { lock?: (orientation: 'landscape') => Promise<void> };

/** Native fullscreen + landscape lock, best effort: iPhones support neither. */
async function requestLandscapeFullscreen() {
    try {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        await (screen.orientation as LockableOrientation).lock?.('landscape');
    } catch {
        // Unsupported or refused: the frame still covers the viewport, rotated if needed.
    }
}

/**
 * Fullscreen mode for a chart frame.
 *
 * The frame is shown as a manual popover: it reaches the browser's top layer
 * (above the header) without being moved in the DOM, so the chart keeps its
 * zoom and hidden series.
 */
export function useChartFullscreen(frameRef: React.RefObject<HTMLElement | null>) {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const isPortraitPhone = useMediaQuery('(orientation: portrait) and (max-width: 639px) and (pointer: coarse)');

    const toggleFullscreen = useCallback(async () => {
        if (isFullscreen) {
            setIsFullscreen(false);
            return;
        }
        await requestLandscapeFullscreen();
        setIsFullscreen(true);
    }, [isFullscreen]);

    useLayoutEffect(() => {
        if (isFullscreen) frameRef.current?.showPopover?.();
    }, [isFullscreen, frameRef]);

    useEffect(() => {
        if (!isFullscreen) return;
        const frame = frameRef.current;

        // The system back gesture or Escape leaves native fullscreen on its own.
        const handleFullscreenChange = () => {
            if (!document.fullscreenElement) setIsFullscreen(false);
        };
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsFullscreen(false);
        };

        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            document.removeEventListener('keydown', handleKeyDown);
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            requestAnimationFrame(() => frame?.scrollIntoView({ block: 'nearest' }));
        };
    }, [isFullscreen, frameRef]);

    return { isFullscreen, isRotated: isFullscreen && isPortraitPhone, toggleFullscreen };
}
