# Weather Explorer

Weather Explorer is a frontend-only weather dashboard built with React, TypeScript, and Vite. Search for a city to see current weather with a condition icon, a scrollable hourly forecast, daily forecast cards with sunrise and sunset times, the past 30 days of historical forecast data with summary statistics and temperature/precipitation charts, an hourly temperature chart with a marked current time, and an hourly details grid.

Climate Explorer compares daily archive data for up to five cities over preset
or custom date ranges. Filter the community data grid to update the temperature
and precipitation charts, or select a chart date to filter the grid. Apply date
range changes when ready to avoid unnecessary archive requests.

Successful Open-Meteo responses are cached in this browser (up to ten forecast
and archive entries). Fresh forecasts are reused for 30 minutes and fresh
archives for 24 hours. If a request fails, a matching older cached response is
shown with its saved time. If there is no matching cache, clearly labeled
synthetic demo data is shown instead; it is not actual weather and uses UTC.
The demo values include illustrative seasonal and day-to-day variation, but do
not model or predict local climate.
Retry requests real data again. Synthetic data is never saved as real data.
For rate limits, hover over, focus, or tap the information icon to see the
message returned by the API.
Browser storage may be unavailable, full, or cleared, and a cache only applies
to the same coordinates, units, and, for archives, date range. City search still
requires the geocoding service; saved cities remain available on this device.

Unit preferences use Zustand for shared state and are saved in the browser's local storage.
Save up to ten cities in this browser for quick access; selecting one updates
the shareable URL. Saved cities stay on this device and can also be added to
Climate Explorer comparisons using the "Add saved cities to comparison" picker.
The selected city, weather tab, and units are stored in the URL, so you can share
a link or return to it later. Link units take precedence over the saved preference
without changing it; choosing units yourself updates the saved preference.
After selecting a city, use the weather tabs to switch views. Arrow keys, Home,
and End move between tabs.
In condition columns, hover, focus, or tap an icon to reveal its description.

## Running locally

Requires Node.js 24.15 or newer. The project uses pnpm through Corepack:

```sh
corepack pnpm install
corepack pnpm dev
```

## Checks

```sh
corepack pnpm test
corepack pnpm run test:coverage
corepack pnpm run lint
corepack pnpm run format:check
corepack pnpm run typecheck
corepack pnpm run build
```

The coverage check includes application source files and requires 100% statement,
branch, function, and line coverage. Test files and test-support code are excluded.

## Attribution

Real weather data by [Open-Meteo.com](https://open-meteo.com/).
Weather icons by [Lucide](https://lucide.dev/); see the
[Lucide and Feather license notices](./public/lucide-license.txt).
Condition tooltips use [Floating UI](https://floating-ui.com/); see its
[license notice](./public/floating-ui-license.txt).
