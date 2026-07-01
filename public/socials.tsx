import {
  IconBrandInstagram,
  IconBrandFacebook,
  IconBrandX,
  IconBrandLinkedin,
  IconWorld,
  type IconProps,
} from "@tabler/icons-react";
import type { ComponentType } from "react";

type Platform = {
  value: string;
  label: string;
  Icon: ComponentType<IconProps>;
  color: string;
};

// Presets get a brand logo; anything else falls back to a globe.
export const SOCIAL_PLATFORMS: Platform[] = [
  { value: "instagram", label: "Instagram", Icon: IconBrandInstagram, color: "#E1306C" },
  { value: "facebook", label: "Facebook", Icon: IconBrandFacebook, color: "#1877F2" },
  { value: "x", label: "X", Icon: IconBrandX, color: "#000000" },
  { value: "linkedin", label: "LinkedIn", Icon: IconBrandLinkedin, color: "#0A66C2" },
  { value: "website", label: "Website", Icon: IconWorld, color: "#495057" },
];

const OTHER: Platform = { value: "website", label: "Website", Icon: IconWorld, color: "#495057" };

export function platformMeta(value?: string | null): Platform {
  return SOCIAL_PLATFORMS.find((p) => p.value === value) ?? OTHER;
}

export const SOCIAL_SELECT_DATA = SOCIAL_PLATFORMS.map((p) => ({ value: p.value, label: p.label }));

export function PlatformIcon({ platform, size = 18 }: { platform?: string | null; size?: number }) {
  const { Icon, color } = platformMeta(platform);
  return <Icon size={size} color={color} />;
}
