import { useCallback, useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const DEFAULT_SPRING = { damping: 26, stiffness: 300, mass: 0.82 } as const;

type UseDetailSwipeBackParams = {
  /** When false, pan is disabled and offset resets. */
  enabled: boolean;
  /** View width used to clamp drag and spring off-screen. */
  width: number;
  /** Called after spring completes (or immediately if width invalid). */
  onPop: () => void;
  /** Minimum horizontal distance (px) to commit back. */
  threshold?: number;
  /** Positive velocity (px/s) along X helps complete a shorter drag. */
  velocityThreshold?: number;
};

/**
 * Full-screen swipe-right-to-dismiss for modal / stack detail screens.
 * Tuned so vertical scrolling usually wins (failOffsetY) and left pans do not activate (activeOffsetX).
 */
export function useDetailSwipeBack({
  enabled,
  width,
  onPop,
  threshold = 72,
  velocityThreshold = 700,
}: UseDetailSwipeBackParams) {
  const translateX = useSharedValue(0);
  const maxShift = Math.max(1, width);

  useEffect(() => {
    cancelAnimation(translateX);
    translateX.value = 0;
  }, [enabled, width, translateX]);

  const pop = useCallback(() => {
    onPop();
  }, [onPop]);

  const resetOffset = useCallback(() => {
    cancelAnimation(translateX);
    translateX.value = 0;
  }, [translateX]);

  const gesture = useMemo(() => {
    const w = maxShift;
    const canRun = enabled && Platform.OS !== 'web';
    return Gesture.Pan()
      .enabled(canRun)
      .activeOffsetX(14)
      .failOffsetY([-38, 38])
      .onUpdate((e) => {
        const tx = Math.max(0, e.translationX);
        translateX.value = Math.min(tx, w * 0.98);
      })
      .onEnd((e) => {
        const { translationX, velocityX } = e;
        const shouldPop =
          translationX >= threshold ||
          (translationX >= threshold * 0.45 && velocityX > velocityThreshold);
        if (shouldPop) {
          translateX.value = withSpring(w, DEFAULT_SPRING, (finished) => {
            if (finished) {
              runOnJS(pop)();
            }
          });
        } else {
          translateX.value = withSpring(0, DEFAULT_SPRING);
        }
      });
  }, [enabled, maxShift, pop, threshold, velocityThreshold]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return { gesture, animatedStyle, resetOffset };
}
