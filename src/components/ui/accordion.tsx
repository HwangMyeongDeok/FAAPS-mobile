import { cn } from "@/lib/utils";
import { useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { ChevronDown } from "lucide-react-native";

import { useThemeColors } from "@/theme/colors";

interface AccordionItemProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function AccordionItem({ title, defaultOpen = false, children, className }: AccordionItemProps) {
  const c = useThemeColors();
  const [open, setOpen] = useState(defaultOpen);
  const rotateAnim = useState(new Animated.Value(defaultOpen ? 1 : 0))[0];

  const toggle = () => {
    Animated.spring(rotateAnim, {
      toValue: open ? 0 : 1,
      friction: 6,
      useNativeDriver: true,
    }).start();
    setOpen(!open);
  };

  return (
    <View className={cn("border-b border-line dark:border-line-dark", className)}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        className="min-h-[44px] flex-row items-center justify-between px-1 py-4"
      >
        <Text className="flex-1 pr-4 text-body font-medium text-ink dark:text-ink-dark">{title}</Text>
        <Animated.View style={{ transform: [{ rotate: rotateAnim.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-180deg"] }) }] }}>
          <ChevronDown size={20} color={c.inkMuted} />
        </Animated.View>
      </Pressable>
      {open && <View className="px-1 pb-4">{children}</View>}
    </View>
  );
}

interface AccordionProps {
  children: React.ReactNode;
  className?: string;
}

export function Accordion({ children, className }: AccordionProps) {
  return <View className={cn("", className)}>{children}</View>;
}
