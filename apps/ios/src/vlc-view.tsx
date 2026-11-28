import type { ComponentType } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { vlcAvailable } from "./vlc-player.ts";

interface NativeProps {
  readonly active: boolean;
  readonly style?: StyleProp<ViewStyle>;
}

interface ExpoNativeViewLoader {
  requireNativeView?: <P>(name: string) => ComponentType<P>;
}

let cachedView: ComponentType<NativeProps> | null | undefined;

function nativeView(): ComponentType<NativeProps> | null {
  if (!vlcAvailable()) return null;

  if (cachedView === undefined) {
    try {
      const expo = require("expo") as ExpoNativeViewLoader;
      cachedView = expo.requireNativeView ? expo.requireNativeView<NativeProps>("VlcPlayer") : null;
    } catch {
      cachedView = null;
    }
  }

  return cachedView;
}

/** Native MobileVLCKit video surface; falls back to an empty black View in non-native tests. */
export function VlcVideoView({
  active = true,
  style,
}: {
  readonly active?: boolean;
  readonly style?: StyleProp<ViewStyle>;
}) {
  const Native = nativeView();

  if (!Native) return <View style={style} />;

  return <Native active={active} style={style} />;
}
