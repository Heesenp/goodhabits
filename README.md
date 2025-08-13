# HabitGrid Win (MVP)

A Windows desktop HabitGrid-like tracker built with **Electron + React + SQLite**.

## Features
- GitHub-style **year heatmap**
- Toggle states: **done / missed / skip**
- **Streak** and **30-day consistency** stats
- **Reminders** with native notifications (background while app is open)
- **Local-first** SQLite database in Electron `userData` folder
- Import/Export data (coming soon placeholder)
- Export PNG of heatmap (coming soon placeholder)

## Dev
```bash
npm install
npm run dev
```
## Build (Windows installer)
```bash
npm run build
npm run dist
```
Requires Node.js 18+.

Added: Export PNG, Import/Export JSON, Daily quote.


## Multi check-ins per day (split cells)
- Set a habit's **Times per day** when creating it.
- If > 1, each heatmap cell is split into slices; completed slices fill left-to-right.
- Left-click cycles count; right-click a cell to set an exact number (0..target).

## Build portable .exe and installer
- Portable EXE: included in Electron Builder targets as `portable`.
- Installer (NSIS): included as default.
- Commands:
```bash
npm install
npm run build
npm run dist
```
This generates both an **installer** and a **portable .exe** inside the `release/` folder.
