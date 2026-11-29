# Weather Explorer

Weather Explorer is a frontend-only weather dashboard built with React, TypeScript, and Vite. Search for a city to see current weather with a condition icon, a scrollable hourly forecast, daily forecast cards with sunrise and sunset times, the past 30 days of historical forecast data with summary statistics and temperature/precipitation charts, an hourly temperature chart with a marked current time, and an hourly details grid.

Climate Explorer compares daily archive data for up to five cities over preset
or custom date ranges. Filter the community data grid to update the temperature
and precipitation charts, or select a chart date to filter the grid.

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

Weather data by [Open-Meteo.com](https://open-meteo.com/).
Weather icons by [Lucide](https://lucide.dev/); see the
[Lucide and Feather license notices](./public/lucide-license.txt).
Condition tooltips use [Floating UI](https://floating-ui.com/); see its
[license notice](./public/floating-ui-license.txt).
