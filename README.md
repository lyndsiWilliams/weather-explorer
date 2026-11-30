# Weather Explorer

[![CI](https://github.com/lyndsiWilliams/weather-explorer/actions/workflows/ci.yml/badge.svg)](https://github.com/lyndsiWilliams/weather-explorer/actions/workflows/ci.yml)

[Live demo](https://weather-explorer-project.vercel.app/)

Weather Explorer is a frontend-only dashboard for exploring current, forecast,
and historical weather. It uses React, TypeScript, Vite, Tailwind CSS, TanStack
Query, Zustand, AG Grid Community, and Apache ECharts.

## Explore

- Search for a city to see current conditions, the next 24 hours, and up to 16
  days of forecasts.
- The Past Month view summarizes the past 30 days with a table and charts. This
  data is based on forecast models, not direct measurements.
- The Details view shows hourly weather in a filterable grid and a temperature
  chart spanning the past 30 days and the forecast.
- Climate Explorer compares daily archive data for up to five cities. Choose a
  preset or a custom range of up to 20 years, then apply it to request data.
  The selected city stays pinned in the comparison.
- Filter the climate grid to update the charts, or select a chart point to
  filter the grid by date. The grid's Date filter provides a keyboard
  alternative. Charts can be maximized; comparison charts also have reset
  controls.

Save up to ten cities in this browser and add them to Climate Explorer from the
saved-city picker. The selected city, tab, and units are included in the URL for
sharing; saved cities and comparison selections are not. A link's units take
precedence over the saved preference without changing it.

Use the arrow keys, Home, and End to navigate weather tabs. Condition icons
show descriptions on hover, focus, or tap. In the hourly grid, press Enter on a
condition cell to focus its icon.

## Data and offline behavior

Weather and city search use [Open-Meteo](https://open-meteo.com/) directly from
the browser; no API key or application backend is required. Unlike weather
data, city search has no cached or synthetic fallback if the service fails.
Previously saved cities can still be selected.

Up to ten successful forecast and archive responses are cached in browser
storage. Fresh forecasts are reused for 30 minutes and archives for 24 hours.
If a request fails, a matching older cached response is shown with its saved
time. Without a matching cache, the app shows clearly labeled synthetic demo
data in UTC. Demo values are illustrative, not actual weather or climate
predictions, and are never saved as real data. Retry requests real data again.

Cached entries match coordinates, units, and, for archives, date range. Browser
storage may be unavailable, full, or cleared. Saved cities and unit preferences
are also local to the browser. For rate limits, hover over, focus, or tap the
information icon to see the API's message.

## Running locally

Requires Node.js 24.15 or newer and Corepack. With Corepack available, it uses
the pnpm version specified in `package.json`:

```sh
corepack pnpm install
corepack pnpm dev
```

Open the local URL printed by Vite. To preview a production build locally:

```sh
corepack pnpm run build
corepack pnpm exec vite preview
```

Vite's preview server is for local verification, not production hosting.

## Checks

```sh
corepack pnpm test
corepack pnpm run test:coverage
corepack pnpm run lint
corepack pnpm run format:check
corepack pnpm run typecheck
corepack pnpm run build
```

The coverage check includes application source files and requires 100%
statement, branch, function, and line coverage. Test files and test-support
code are excluded.

GitHub Actions runs these checks on every push to `main` and on every pull
request.

## Deployment

The app is deployed on Vercel as a Vite project. For a deployment, use Node.js
24 and the pnpm version in `package.json`; the production build outputs static
files to `dist`. No application environment variables are required.

The default Vite configuration assumes the app is hosted at the root of a
domain. Hosting under a path prefix requires configuring Vite's `base` option.
City and view links use query parameters on the app's page.

## Attribution

Real weather data by [Open-Meteo.com](https://open-meteo.com/).
Weather icons by [Lucide](https://lucide.dev/); see the
[Lucide and Feather license notices](./public/lucide-license.txt).
Condition tooltips use [Floating UI](https://floating-ui.com/); see its
[license notice](./public/floating-ui-license.txt).
