import { Gesture } from 'react-native-gesture-handler';
import { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

interface UseHorizontalSwipeOptions<T extends string> {
  currentTab: T;
  setTab: (tab: T) => void;
  tabOrder: readonly T[];
  canSwipe?: boolean;
  /** When false, keep content fixed while swiping; still switches tab on release. */
  translateDuringSwipe?: boolean;
  swipeThreshold?: number;
  springConfig?: any;
}

export function useHorizontalSwipe<T extends string>({
  currentTab,
  setTab,
  tabOrder,
  canSwipe = true,
  translateDuringSwipe = true,
  swipeThreshold = 60,
  springConfig = { damping: 22, stiffness: 180 },
}: UseHorizontalSwipeOptions<T>) {
  const translateX = useSharedValue(0);
  const currentIndex = tabOrder.indexOf(currentTab);

  const gesture = Gesture.Pan()
    .activeOffsetX([-25, 25])
    .failOffsetY([-12, 12])
    .enabled(canSwipe)
    .onUpdate((event) => {
      if (translateDuringSwipe) {
        translateX.value = event.translationX;
      }
    })
    .onEnd((event) => {
      const { translationX, velocityX } = event;
      let newIndex = currentIndex;

      const shouldSwitch = Math.abs(translationX) > swipeThreshold || Math.abs(velocityX) > 800;

      if (shouldSwitch) {
        if (translationX < 0 && currentIndex < tabOrder.length - 1) {
          newIndex = currentIndex + 1;
        } else if (translationX > 0 && currentIndex > 0) {
          newIndex = currentIndex - 1;
        }
      }

      if (!translateDuringSwipe) {
        if (newIndex !== currentIndex) {
          runOnJS(setTab)(tabOrder[newIndex] as T);
        }
        translateX.value = 0;
        return;
      }

      const target = newIndex !== currentIndex ? (newIndex - currentIndex) * 80 : 0;

      translateX.value = withSpring(target, springConfig, (finished) => {
        if (finished && newIndex !== currentIndex) {
          runOnJS(setTab)(tabOrder[newIndex] as T);
        }
        translateX.value = withSpring(0, springConfig);
      });
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return { gesture, animatedStyle };
}
