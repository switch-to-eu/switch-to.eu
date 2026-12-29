import { useTranslations } from "next-intl";
import {
  RegionBadge as BaseRegionBadge,
  type RegionBadgeProps,
} from "@switch-to-eu/ui/components/region-badge";

const KEY = { eu: "eu", "eu-friendly": "euFriendly", "non-eu": "nonEu" } as const;

/** The shared region badge, with its label and tooltip in the page language. */
export function RegionBadge(props: Omit<RegionBadgeProps, "label" | "tooltip">) {
  const t = useTranslations("services.region");
  const key = KEY[props.region];
  return <BaseRegionBadge {...props} label={t(`${key}.label`)} tooltip={t(`${key}.tooltip`)} />;
}
