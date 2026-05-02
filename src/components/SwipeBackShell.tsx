import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export type SwipeBackShellHandle = {
  closeAnimated: () => void;
};

type GestureMode = 'edge' | 'full';

type SwipeBackShellProps = {
  /** When false, children still render but swipe is disabled (optional). Prefer unmounting when not needed. */
  enabled?: boolean;
  /** Changes reset entry animation (e.g. selected id). */
  openKey: string | number;
  /** Called after close animation finishes. */
  onClosed: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  gestureMode?: GestureMode;
  /** Left-edge capture width when `gestureMode` is `edge`. */
  edgeWidth?: number;
  /** Left-edge capture width when `gestureMode` is `full` (helps iOS nested scroll views). */
  fullModeEdgeWidth?: number;
  /** Dim the content behind this shell (modal-style). */
  withBackdrop?: boolean;
  backdropColor?: string;
  backdropMaxOpacity?: number;
  /** Optional underlay content revealed only while swiping. */
  underlay?: React.ReactNode;
  /** Avoid starting full-swipe from extreme left edge. */
  leftEdgeDeadZone?: number;
  /** Horizontal movement needed before full swipe captures. */
  activationDx?: number;
  /** Horizontal-to-vertical intent ratio required before full swipe captures. */
  directionRatio?: number;
  /** Distance threshold ratio (of screen width) to close on release. */
  closeDistanceRatio?: number;
  /** Velocity threshold to close on release. */
  closeVelocity?: number;
};

export const SwipeBackShell = forwardRef<SwipeBackShellHandle, SwipeBackShellProps>(function SwipeBackShell(
  {
    enabled = true,
    openKey,
    onClosed,
    children,
    style,
    contentStyle,
    gestureMode = 'full',
    edgeWidth = 28,
    fullModeEdgeWidth = 28,
    withBackdrop = false,
    backdropColor = '#0F172A',
    backdropMaxOpacity = 0.18,
    underlay,
    leftEdgeDeadZone = 0,
    activationDx = 10,
    directionRatio = 1.1,
    closeDistanceRatio = 0.28,
    closeVelocity = 0.5,
  },
  ref,
) {
  const { width: screenWidth } = useWindowDimensions();
  const translateX = useRef(new Animated.Value(0)).current;

  const runEntry = useCallback(() => {
    if (!screenWidth) return;
    translateX.setValue(screenWidth);
    Animated.timing(translateX, {
      toValue: 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [screenWidth, translateX]);

  useEffect(() => {
    runEntry();
  }, [openKey, runEntry]);

  const closeAnimated = useCallback(() => {
    if (!screenWidth) {
      onClosed();
      return;
    }
    Animated.timing(translateX, {
      toValue: screenWidth,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onClosed();
    });
  }, [onClosed, screenWidth, translateX]);

  useImperativeHandle(ref, () => ({ closeAnimated }), [closeAnimated]);

  const backdropOpacity = translateX.interpolate({
    inputRange: [0, screenWidth],
    outputRange: [backdropMaxOpacity, 0],
    extrapolate: 'clamp',
  });
  const underlayOpacity = translateX.interpolate({
    inputRange: [0, 1, screenWidth],
    outputRange: [0, 1, 1],
    extrapolate: 'clamp',
  });

  const fullPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, g) =>
          enabled &&
          gestureMode === 'full' &&
          g.x0 >= leftEdgeDeadZone &&
          g.dx > activationDx &&
          Math.abs(g.dx) > Math.abs(g.dy) * directionRatio,
        onMoveShouldSetPanResponder: (_, g) =>
          enabled &&
          gestureMode === 'full' &&
          g.x0 >= leftEdgeDeadZone &&
          g.dx > activationDx &&
          Math.abs(g.dx) > Math.abs(g.dy) * directionRatio,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => {
          const nextX = Math.max(0, Math.min(screenWidth, g.dx));
          translateX.setValue(nextX);
        },
        onPanResponderRelease: (_, g) => {
          const shouldClose = g.dx > screenWidth * closeDistanceRatio || g.vx > closeVelocity;
          if (shouldClose) {
            closeAnimated();
            return;
          }
          Animated.spring(translateX, {
            toValue: 0,
            damping: 24,
            stiffness: 260,
            mass: 0.9,
            useNativeDriver: true,
          }).start();
        },
      }),
    [
      activationDx,
      closeAnimated,
      closeDistanceRatio,
      closeVelocity,
      directionRatio,
      enabled,
      gestureMode,
      leftEdgeDeadZone,
      screenWidth,
      translateX,
    ],
  );

  const edgePan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, g) =>
          enabled &&
          gestureMode === 'edge' &&
          g.x0 <= edgeWidth &&
          g.dx > 8 &&
          Math.abs(g.dx) > Math.abs(g.dy) * 1.05,
        onMoveShouldSetPanResponder: (_, g) =>
          enabled &&
          gestureMode === 'edge' &&
          g.x0 <= edgeWidth &&
          g.dx > 8 &&
          Math.abs(g.dx) > Math.abs(g.dy) * 1.05,
        onPanResponderMove: (_, g) => {
          const nextX = Math.max(0, Math.min(screenWidth, g.dx));
          translateX.setValue(nextX);
        },
        onPanResponderRelease: (_, g) => {
          const shouldClose = g.dx > screenWidth * 0.28 || g.vx > 0.5;
          if (shouldClose) {
            closeAnimated();
            return;
          }
          Animated.spring(translateX, {
            toValue: 0,
            damping: 24,
            stiffness: 260,
            mass: 0.9,
            useNativeDriver: true,
          }).start();
        },
      }),
    [closeAnimated, edgeWidth, enabled, gestureMode, screenWidth, translateX],
  );

  return (
    <View style={[styles.root, style]}>
      {underlay ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.underlay, { opacity: underlayOpacity }]}
        >
          {underlay}
        </Animated.View>
      ) : null}
      {withBackdrop ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.backdrop, { backgroundColor: backdropColor, opacity: backdropOpacity }]}
        />
      ) : null}
      <Animated.View
        style={[styles.sheet, contentStyle, { transform: [{ translateX }] }]}
        {...(gestureMode === 'full' ? fullPan.panHandlers : undefined)}
      >
        {children}
      </Animated.View>
      {gestureMode === 'full' ? (
        <View
          style={[styles.edgeStrip, { width: fullModeEdgeWidth }]}
          {...fullPan.panHandlers}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      ) : null}
      {gestureMode === 'edge' ? (
        <View
          style={[styles.edgeStrip, { width: edgeWidth }]}
          {...edgePan.panHandlers}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  underlay: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    flex: 1,
  },
  edgeStrip: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    zIndex: 20,
    backgroundColor: 'transparent',
  },
});
