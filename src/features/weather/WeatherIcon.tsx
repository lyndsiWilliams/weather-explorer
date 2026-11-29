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
import type { NullableNumber } from "../../api/types";
import {
  getWeatherCondition,
  type WeatherIconName,
} from "../../api/weatherCodes";
import { TooltipButton } from "../../components/TooltipButton";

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
  const condition = getWeatherCondition(code);

  return (
    <TooltipButton
      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-sky-700"
      description={condition.label}
      label={condition.label}
      tabIndex={inGrid ? -1 : 0}
    >
      <WeatherIcon icon={condition.icon} isDay={null} size={20} />
    </TooltipButton>
  );
}
