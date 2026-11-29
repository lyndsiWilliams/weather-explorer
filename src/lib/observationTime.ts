interface ObservationTimes {
  cityTime: string;
  userTime: string;
}

interface CityDateTime {
  date: string;
  monthDay: string;
  weekday: string;
  time: string;
}

export function parseLocalTimeWithUtcOffset(
  localTime: string,
  utcOffsetSeconds: number,
): Date | null {
  const timestamp = Date.parse(`${localTime}Z`) - utcOffsetSeconds * 1000;
  if (!Number.isFinite(utcOffsetSeconds) || !Number.isFinite(timestamp)) {
    return null;
  }
  return new Date(timestamp);
}

export function formatCityDateTime(
  localTime: string,
  utcOffsetSeconds: number,
  cityTimezone: string,
): CityDateTime | null {
  const instant = parseLocalTimeWithUtcOffset(localTime, utcOffsetSeconds);
  if (!cityTimezone || !instant) {
    return null;
  }

  try {
    const date = new Intl.DateTimeFormat(undefined, {
      timeZone: cityTimezone,
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(instant);
    const monthDay = new Intl.DateTimeFormat(undefined, {
      timeZone: cityTimezone,
      month: "short",
      day: "numeric",
    }).format(instant);
    const weekday = new Intl.DateTimeFormat(undefined, {
      timeZone: cityTimezone,
      weekday: "short",
    }).format(instant);
    const time = new Intl.DateTimeFormat(undefined, {
      timeZone: cityTimezone,
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(instant);
    return { date, monthDay, weekday, time };
  } catch (error) {
    if (error instanceof RangeError) {
      return null;
    }
    throw error;
  }
}

export function formatObservationTimes(
  localTime: string,
  utcOffsetSeconds: number,
  cityTimezone: string,
  userTimezone: string,
): ObservationTimes | null {
  // Open-Meteo's ISO timestamp uses the response's fixed UTC offset.
  const instant = parseLocalTimeWithUtcOffset(localTime, utcOffsetSeconds);
  if (!cityTimezone || !userTimezone || !instant) {
    return null;
  }

  const format = (timezone: string) =>
    new Intl.DateTimeFormat(undefined, {
      timeZone: timezone,
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(instant);

  try {
    // Both displays use the same instant, with DST handled by the browser.
    return { cityTime: format(cityTimezone), userTime: format(userTimezone) };
  } catch (error) {
    if (error instanceof RangeError) {
      return null;
    }
    throw error;
  }
}

export function formatCityClockTime(
  localTime: string,
  utcOffsetSeconds: number,
  cityTimezone: string,
): string | null {
  const instant = parseLocalTimeWithUtcOffset(localTime, utcOffsetSeconds);
  if (!cityTimezone || !instant) {
    return null;
  }

  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: cityTimezone,
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(instant);
  } catch (error) {
    if (error instanceof RangeError) {
      return null;
    }
    throw error;
  }
}
