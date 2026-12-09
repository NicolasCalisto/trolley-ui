import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";

import { colors, fonts, spacing } from "../theme";

const ITEMS = [
  { emoji: "🧼", x: -74, y: -28, rotate: "-35deg", delay: 0 },
  { emoji: "🥦", x: 74, y: -48, rotate: "30deg", delay: 180 },
  { emoji: "🧀", x: -62, y: -78, rotate: "-20deg", delay: 360 },
  { emoji: "🍞", x: 66, y: -82, rotate: "35deg", delay: 540 },
] as const;

export function WakeUpAnimation() {
  const wheelSpin = useRef(new Animated.Value(0)).current;
  const cartBounce = useRef(new Animated.Value(0)).current;
  const itemAnimations = useMemo(
    () =>
      ITEMS.map(() => ({
        x: new Animated.Value(0),
        y: new Animated.Value(0),
        rotate: new Animated.Value(0),
        opacity: new Animated.Value(0),
        scale: new Animated.Value(0.8),
      })),
    [],
  );

  useEffect(() => {
    const wheelLoop = Animated.loop(
      Animated.timing(wheelSpin, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const bounceLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cartBounce, {
          toValue: -3,
          duration: 240,
          easing: Easing.out(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(cartBounce, {
          toValue: 0,
          duration: 240,
          easing: Easing.in(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const itemLoops = itemAnimations.map((animation, index) => {
      const item = ITEMS[index];
      return Animated.loop(
        Animated.sequence([
          Animated.delay(item.delay),
          Animated.parallel([
            Animated.timing(animation.x, {
              toValue: -item.x,
              duration: 720,
              easing: Easing.in(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(animation.y, {
              toValue: -item.y,
              duration: 720,
              easing: Easing.in(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(animation.rotate, {
              toValue: 1,
              duration: 720,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(animation.opacity, {
              toValue: 1,
              duration: 120,
              useNativeDriver: true,
            }),
            Animated.timing(animation.scale, {
              toValue: 1,
              duration: 220,
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(animation.opacity, {
              toValue: 0,
              duration: 180,
              useNativeDriver: true,
            }),
            Animated.timing(animation.y, {
              toValue: 4,
              duration: 180,
              useNativeDriver: true,
            }),
          ]),
          Animated.delay(220),
          Animated.parallel([
            Animated.timing(animation.x, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            }),
            Animated.timing(animation.y, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            }),
            Animated.timing(animation.rotate, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            }),
            Animated.timing(animation.scale, {
              toValue: 0.8,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
        ]),
      );
    });

    wheelLoop.start();
    bounceLoop.start();
    itemLoops.forEach((loop) => loop.start());
    return () => {
      wheelLoop.stop();
      bounceLoop.stop();
      itemLoops.forEach((loop) => loop.stop());
    };
  }, [cartBounce, itemAnimations, wheelSpin]);

  const wheelRotation = wheelSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={styles.container}>
      <View style={styles.scene}>
        {ITEMS.map((item, index) => {
          const animation = itemAnimations[index];
          const rotation = animation.rotate.interpolate({
            inputRange: [0, 1],
            outputRange: ["0deg", item.rotate],
          });
          return (
            <Animated.Text
              key={item.emoji}
              style={[
                styles.item,
                {
                  opacity: animation.opacity,
                  transform: [
                    { translateX: item.x },
                    { translateY: item.y },
                    { translateX: animation.x },
                    { translateY: animation.y },
                    { rotate: rotation },
                    { scale: animation.scale },
                  ],
                },
              ]}
            >
              {item.emoji}
            </Animated.Text>
          );
        })}

        <Animated.View
          style={[styles.cart, { transform: [{ translateY: cartBounce }] }]}
        >
          <Image
            source={require("@/assets/img/login-cart.png")}
            style={styles.cartImage}
            resizeMode="contain"
          />
          <Animated.View
            style={[styles.wheel, styles.leftWheel, { transform: [{ rotate: wheelRotation }] }]}
          >
            <View style={styles.wheelDot} />
          </Animated.View>
          <Animated.View
            style={[styles.wheel, styles.rightWheel, { transform: [{ rotate: wheelRotation }] }]}
          >
            <View style={styles.wheelDot} />
          </Animated.View>
        </Animated.View>
      </View>
      <Text style={styles.text}>Preparando sua cestinha...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  scene: {
    width: 190,
    height: 116,
    alignItems: "center",
    justifyContent: "center",
  },
  item: {
    position: "absolute",
    left: 80,
    top: 38,
    fontSize: 22,
  },
  cart: {
    position: "absolute",
    width: 124,
    height: 124,
    bottom: 0,
  },
  cartImage: {
    width: "100%",
    height: "100%",
  },
  wheel: {
    position: "absolute",
    top: 91,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  leftWheel: {
    left: 45,
  },
  rightWheel: {
    left: 93,
  },
  wheelDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.secondary,
    transform: [{ translateY: -3 }],
  },
  text: {
    fontFamily: fonts.textMedium,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
  },
});
