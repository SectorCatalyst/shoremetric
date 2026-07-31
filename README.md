# Shoremetric

Live operating-window intelligence for coastal field work. Shoremetric retrieves a three-day Open-Meteo forecast and evaluates consecutive daylight hours against user-defined wind, gust, precipitation and temperature limits.

## Run locally

```bash
npm install
npm run dev
```

Use `npm run check` for linting, type checks, model tests and the static production build. The deployable export is written to `out/`.

Shoremetric is a planning aid, not a marine forecast, navigation service or operational clearance.

Built with Next.js, React, Anime.js, Motion and the Open-Meteo APIs.
