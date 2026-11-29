import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  safePolygon,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useInteractions,
  useRole,
} from "@floating-ui/react";
import {
  Circle,
  CircleHelp,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import type { NullableNumber } from "../../api/types";
import {
  getWeatherCondition,
  type WeatherIconName,
} from "../../api/weatherCodes";

const dayIcons: Record<WeatherIconName, LucideIcon> = {
  "clear-sky": Sun,
  "mainly-clear": CloudSun,
  "partly-cloudy": CloudSun,
  overcast: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  "rain-showers": CloudRainWind,
  "snow-showers": CloudSnow,
  thunderstorm: CloudLightning,
  "thunderstorm-hail": CloudHail,
  unknown: CircleHelp,
};
const nightIcons: Record<WeatherIconName, LucideIcon> = {
  ...dayIcons,
  "clear-sky": Moon,
  "mainly-clear": CloudMoon,
  "partly-cloudy": CloudMoon,
};
const neutralIcons: Record<WeatherIconName, LucideIcon> = {
  ...dayIcons,
  "clear-sky": Circle,
  "mainly-clear": Cloud,
  "partly-cloudy": Cloud,
};

interface WeatherIconProps {
  icon: WeatherIconName;
  isDay: NullableNumber;
  size?: number;
}

export function WeatherIcon({ icon, isDay, size = 32 }: WeatherIconProps) {
  const icons =
    isDay === 1 ? dayIcons : isDay === 0 ? nightIcons : neutralIcons;
  const Icon = icons[icon];

  return (
    <Icon
      aria-hidden="true"
      className="shrink-0 text-sky-700"
      focusable="false"
      size={size}
      strokeWidth={1.7}
    />
  );
}

export function WeatherConditionIcon({
  code,
  inGrid = false,
}: {
  code: NullableNumber;
  inGrid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const condition = getWeatherCondition(code);
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "top",
    middleware: [offset(6), flip(), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
  });
  const { setReference, setFloating } = refs;
  const hover = useHover(context, {
    mouseOnly: true,
    handleClose: safePolygon(),
  });
  const focus = useFocus(context);
  const click = useClick(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "tooltip" });
  const { getReferenceProps, getFloatingProps } = useInteractions([
    hover,
    focus,
    click,
    dismiss,
    role,
  ]);

  return (
    <>
      <button
        {...getReferenceProps()}
        aria-label={condition.label}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-sky-700"
        ref={setReference}
        tabIndex={inGrid ? -1 : 0}
        type="button"
      >
        <WeatherIcon icon={condition.icon} isDay={null} size={20} />
      </button>
      {open && (
        <FloatingPortal>
          <div
            {...getFloatingProps()}
            className="z-50 rounded bg-slate-900 px-2 py-1 text-sm text-white shadow"
            ref={setFloating}
            style={floatingStyles}
          >
            {condition.label}
          </div>
        </FloatingPortal>
      )}
    </>
  );
}
