import type {
  ArchiveRequest,
  ArchiveResponse,
  ForecastRequest,
  ForecastResponse,
  LocationCoordinates,
  WeatherUnits,
} from "./types";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const YEAR_DAYS = 365.2425;

function round(value: number, decimals: number): number {
  const scale = 10 ** decimals;
  return Math.round(value * scale) / scale;
}

function temperature(celsius: number, units: WeatherUnits): number {
  return round(
    units.temperature === "fahrenheit" ? (celsius * 9) / 5 + 32 : celsius,
    1,
  );
}

function precipitation(millimeters: number, units: WeatherUnits): number {
  return round(
    units.precipitation === "inch" ? millimeters / 25.4 : millimeters,
    3,
  );
}

function windSpeed(kmh: number, units: WeatherUnits): number {
  return round(units.windSpeed === "mph" ? kmh / 1.609344 : kmh, 1);
}

function dateAt(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function timeAt(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 16);
}

// Stable noise makes overlapping date ranges agree without storing demo data.
function noise(value: number): number {
  const result = Math.sin(value * 12.9898) * 43758.5453;
  return result - Math.floor(result);
}

function solarTimes(day: number, location: LocationCoordinates) {
  // Approximate solar noon and daylight in UTC, not the city's local timezone.
  const season = Math.cos(((day - 200) * 2 * Math.PI) / YEAR_DAYS);
  const daylight = 12 + (4 * location.latitude * season) / 90;
  const noonUtc = 12 - location.longitude / 15;
  return {
    sunrise: day * DAY_MS + (noonUtc - daylight / 2) * HOUR_MS,
    sunset: day * DAY_MS + (noonUtc + daylight / 2) * HOUR_MS,
  };
}

function syntheticDay(day: number, location: LocationCoordinates) {
  const seed = location.latitude * 1.7 + location.longitude * 0.9;
  // Blend latitude, season, and deterministic variation; this is not climate data.
  const season = Math.cos(((day - 200) * 2 * Math.PI) / YEAR_DAYS);
  const mean =
    26 -
    Math.abs(location.latitude) * 0.29 +
    location.latitude * 0.22 * season +
    2.4 * Math.sin(day * 0.19 + seed) +
    1.4 * Math.sin(day * 0.61 + seed * 0.5) +
    (noise(day + seed) - 0.5) * 1.6;
  const range = 4 + noise(day + seed + 8) * 2.5;
  const cloud =
    0.5 +
    0.25 * Math.sin(day * 0.53 + seed) +
    0.15 * Math.sin(day * 1.3 + seed * 0.5) +
    0.1 * (noise(day + seed + 19) - 0.5);
  const rain =
    cloud > 0.58 ? 0.6 + (cloud - 0.58) * 25 + noise(day + seed + 31) * 2 : 0;
  const rainStart = Math.floor(noise(day + seed + 42) * 19);
  const rainHours = 3 + Math.floor(noise(day + seed + 51) * 4);
  const peakHour = Math.round(15 - location.longitude / 15);
  const probability = Math.round(rain > 0 ? 65 + cloud * 30 : 10 + cloud * 50);
  const { sunrise, sunset } = solarTimes(day, location);

  return {
    high: mean + range,
    low: mean - range,
    cloud,
    rain,
    rainStart,
    rainHours,
    peakHour,
    probability,
    sunrise,
    sunset,
  };
}

type SyntheticDay = ReturnType<typeof syntheticDay>;

function syntheticHour(day: SyntheticDay, hour: number) {
  const cycle = Math.cos(((hour - day.peakHour) * 2 * Math.PI) / 24);
  const temperature =
    (day.high + day.low) / 2 + ((day.high - day.low) / 2) * cycle;
  const inRainWindow =
    hour >= day.rainStart && hour < day.rainStart + day.rainHours;
  // Distribute the daily total across the rain window.
  const rain = inRainWindow ? day.rain / day.rainHours : 0;
  const humidity = Math.round(
    60 + day.cloud * 23 - cycle * 8 + (rain > 0 ? 7 : 0),
  );
  const wind = 8 + day.cloud * 5 + 2 * Math.sin((hour + day.peakHour) / 3);
  const weatherCode =
    rain > 0
      ? temperature < 0
        ? 71
        : 61
      : day.cloud > 0.6
        ? 3
        : day.cloud > 0.4
          ? 2
          : day.cloud > 0.2
            ? 1
            : 0;
  return {
    temperature,
    rain,
    humidity,
    wind,
    weatherCode,
    probability: inRainWindow
      ? day.probability
      : Math.round(day.probability * 0.5),
  };
}

export function createSyntheticArchive(
  request: ArchiveRequest,
): ArchiveResponse {
  const start = Date.parse(`${request.startDate}T00:00:00Z`);
  const end = Date.parse(`${request.endDate}T00:00:00Z`);
  const time: string[] = [];
  const high: number[] = [];
  const low: number[] = [];
  const rain: number[] = [];
  for (let timestamp = start; timestamp <= end; timestamp += DAY_MS) {
    const day = syntheticDay(Math.floor(timestamp / DAY_MS), request);
    time.push(dateAt(timestamp));
    high.push(temperature(day.high, request.units));
    low.push(temperature(day.low, request.units));
    rain.push(precipitation(day.rain, request.units));
  }
  return {
    timezone: "UTC",
    daily: {
      time,
      temperature_2m_max: high,
      temperature_2m_min: low,
      precipitation_sum: rain,
    },
  };
}

export function createSyntheticForecast(
  request: ForecastRequest,
  now = new Date(),
): ForecastResponse {
  const today = Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
  const start = today - 30 * DAY_MS;
  const archive = createSyntheticArchive({
    ...request,
    startDate: dateAt(start),
    endDate: dateAt(today + 15 * DAY_MS),
  });
  const hourly: ForecastResponse["hourly"] = {
    time: [],
    temperature_2m: [],
    relative_humidity_2m: [],
    precipitation: [],
    precipitation_probability: [],
    weather_code: [],
    wind_speed_10m: [],
  };
  const daily: ForecastResponse["daily"] = {
    ...archive.daily,
    weather_code: [],
    precipitation_probability_max: [],
    sunrise: [],
    sunset: [],
  };

  for (let index = 0; index < 46; index += 1) {
    const timestamp = start + index * DAY_MS;
    const day = syntheticDay(Math.floor(timestamp / DAY_MS), request);
    const midday = syntheticHour(day, day.peakHour);
    daily.weather_code.push(
      day.rain > 0 ? (midday.temperature < 0 ? 71 : 61) : midday.weatherCode,
    );
    daily.precipitation_probability_max.push(day.probability);
    daily.sunrise.push(timeAt(day.sunrise));
    daily.sunset.push(timeAt(day.sunset));
    for (let hour = 0; hour < 24; hour += 1) {
      const sample = syntheticHour(day, hour);
      hourly.time.push(timeAt(timestamp + hour * HOUR_MS));
      hourly.temperature_2m.push(
        temperature(sample.temperature, request.units),
      );
      hourly.relative_humidity_2m.push(sample.humidity);
      hourly.precipitation.push(precipitation(sample.rain, request.units));
      hourly.precipitation_probability.push(sample.probability);
      hourly.weather_code.push(sample.weatherCode);
      hourly.wind_speed_10m.push(windSpeed(sample.wind, request.units));
    }
  }

  const todayDay = Math.floor(today / DAY_MS);
  const current = syntheticHour(
    syntheticDay(todayDay, request),
    now.getUTCHours(),
  );
  // At some longitudes, a day's sunrise or sunset falls on a neighboring UTC date.
  const isDay = [todayDay - 1, todayDay, todayDay + 1].some((day) => {
    const { sunrise, sunset } = solarTimes(day, request);
    return now.getTime() >= sunrise && now.getTime() < sunset;
  });
  return {
    timezone: "UTC",
    utc_offset_seconds: 0,
    current: {
      time: timeAt(now.getTime()),
      temperature_2m: temperature(current.temperature, request.units),
      apparent_temperature: temperature(
        current.temperature -
          (current.wind - 10) * 0.12 +
          (current.humidity - 60) * 0.015,
        request.units,
      ),
      relative_humidity_2m: current.humidity,
      precipitation: precipitation(current.rain, request.units),
      weather_code: current.weatherCode,
      wind_speed_10m: windSpeed(current.wind, request.units),
      is_day: isDay ? 1 : 0,
    },
    hourly,
    daily,
  };
}
