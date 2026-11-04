import { useState } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressableScaleProps extends PressableProps {
  style?: StyleProp<ViewStyle>;
  /** Échelle appliquée pendant l'appui. 0.97 pour une rangée/carte, 0.95 pour un petit bouton. */
  scaleTo?: number;
}

/**
 * Pressable avec retour tactile (scale down au press-in, retour au press-out) — transition CSS
 * Reanimated tournant sur le thread UI, budget "feedback" (120ms, pas de rebond : c'est un état,
 * pas un geste). `transform`/`opacity` uniquement, donc gratuit niveau layout.
 */
export function PressableScale({ style, scaleTo = 0.97, onPressIn, onPressOut, ...props }: PressableScaleProps) {
  const [pressed, setPressed] = useState(false);

  return (
    <AnimatedPressable
      style={[
        style,
        {
          transform: [{ scale: pressed ? scaleTo : 1 }],
          transitionProperty: "transform",
          transitionDuration: 120,
          transitionTimingFunction: "ease-out",
        },
      ]}
      onPressIn={(e) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      {...props}
    />
  );
}
