/**
 * Reveal — a short entrance for a section, and the press feedback helper.
 *
 * Motion here is deliberately small: content fades and lifts 8px into place,
 * staggered by index, and a press scales to 0.98. Nothing moves for longer
 * than ~350ms and nothing loops.
 *
 * Reduced motion is respected: when the OS "reduce motion" setting is on,
 * `Reveal` renders its children at rest with no animation at all, and
 * `usePressScale` returns a static style.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Pressable, type PressableProps } from "react-native";
import Animated, {
  Easing,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";

/** Reads the OS reduce-motion preference, and keeps following it. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduce(value);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return reduce;
}

interface RevealProps {
  children: ReactNode;
  /** Stagger slot: each step adds 40ms, capped so a long page never crawls. */
  index?: number;
  className?: string;
}

/** Fade + 8px lift on mount, staggered by `index`. Static under reduce-motion. */
export function Reveal({ children, index = 0, className }: RevealProps) {
  const reduce = useReduceMotion();
  const progress = useSharedValue(reduce ? 1 : 0);

  useEffect(() => {
    if (reduce) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(
      Math.min(index, 6) * 40,
      withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }),
    );
  }, [index, progress, reduce]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 8 }],
  }));

  if (reduce) return <>{children}</>;

  return (
    <Animated.View className={className} style={style}>
      {children}
    </Animated.View>
  );
}

/** Press feedback: scale to 0.98 while held. Static under reduce-motion. */
export function PressableScale({ children, scaleTo = 0.98, ...props }: PressableProps & {
  children: ReactNode;
  scaleTo?: number;
}) {
  const reduce = useReduceMotion();
  const scale = useSharedValue(1);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  // Reanimated shared values are only writable from a worklet, so the spring
  // runs through `runOnUI` rather than being assigned on the JS thread.
  const pressIn = useCallback(() => {
    if (reduce) return;
    runOnUI(() => {
      scale.value = withSpring(scaleTo, { damping: 20, stiffness: 400 });
    })();
  }, [reduce, scale, scaleTo]);

  const pressOut = useCallback(() => {
    runOnUI(() => {
      scale.value = withSpring(1, { damping: 20, stiffness: 400 });
    })();
  }, [scale]);

  return (
    <Pressable
      {...props}
      onPressIn={(e) => {
        pressIn();
        props.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressOut();
        props.onPressOut?.(e);
      }}
    >
      <Animated.View style={reduce ? undefined : style}>{children}</Animated.View>
    </Pressable>
  );
}
