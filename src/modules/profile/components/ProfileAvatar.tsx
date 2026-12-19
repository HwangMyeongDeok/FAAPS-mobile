import { Camera } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { apiErrorMessage } from "@/lib/apiError";
import { useRemoveAvatar, useUploadAvatar } from "@/lib/queries/profile";
import { toast } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";

import { pickAvatar, prepareAvatar } from "../avatar";

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0].toUpperCase())
    .join("");

/** The profile picture with its "change" and "remove" actions. */
export function ProfileAvatar({ fullName, avatarUrl }: { fullName: string; avatarUrl: string | null }) {
  const c = useThemeColors();
  const upload = useUploadAvatar();
  const remove = useRemoveAvatar();
  const [picking, setPicking] = useState(false);
  // Remembers the URL that failed, so a new picture gets its own chance.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const busy = picking || upload.isPending || remove.isPending;

  const change = async () => {
    if (busy) return;
    setPicking(true);
    try {
      const asset = await pickAvatar();
      if (!asset) return;
      await upload.mutateAsync(await prepareAvatar(asset));
      toast.success("Avatar updated");
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setPicking(false);
    }
  };

  const clear = async () => {
    if (busy) return;
    try {
      await remove.mutateAsync();
      toast.success("Avatar removed");
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  return (
    <View className="items-center">
      <Pressable
        onPress={() => void change()}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Change photo"
        accessibilityState={{ busy, disabled: busy }}
        className="active:opacity-80"
      >
        <View className="h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-primary">
          {avatarUrl && avatarUrl !== brokenUrl ? (
            <Image
              source={{ uri: avatarUrl }}
              style={{ width: 96, height: 96 }}
              accessibilityIgnoresInvertColors
              onError={() => setBrokenUrl(avatarUrl)}
            />
          ) : (
            <Text className="text-[30px] text-white" style={{ fontWeight: "700" }}>
              {initialsOf(fullName)}
            </Text>
          )}
          {busy ? (
            <View
              className="absolute inset-0 items-center justify-center"
              style={{ backgroundColor: "rgba(0,0,0,0.45)" }}
            >
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : null}
        </View>
        <View
          className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full"
          style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }}
        >
          <Camera size={15} color={c.ink} />
        </View>
      </Pressable>
      {avatarUrl ? (
        <Pressable
          onPress={() => void clear()}
          disabled={busy}
          accessibilityRole="button"
          hitSlop={8}
          className="mt-2 active:opacity-70"
        >
          <Text className="text-[12px]" style={{ color: c.danger, fontWeight: "600" }}>
            Remove photo
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
