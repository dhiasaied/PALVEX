<div align="center">

# PALVEX

**Plan a truck load in 3D, then watch it happen.**

Angular 22 · Vite 8 · Three.js · Angular Three · GSAP

![The PALVEX opening tour: a 3D warehouse with four docks](docs/screenshots/tour.jpg)

</div>

## Contents

[Project Name](#project-name) · [Overview](#overview) · [Project Objectives](#project-objectives) · [Features](#features) · [Technologies Used](#technologies-used) · [UI/UX Design](#uiux-design) · [Project Architecture](#project-architecture) · [Installation](#installation) · [Getting Started](#getting-started) · [Project Structure](#project-structure) · [Configuration](#configuration) · [Screenshots & Preview](#screenshots--preview) · [Video Presentation](#video-presentation) · [Performance & Optimization](#performance--optimization) · [Responsive Design](#responsive-design) · [Security](#security) · [Future Improvements](#future-improvements) · [Author](#author) · [License](#license)

## Project Name

**PALVEX**: a 3D loading-dock planner for the browser.

## Overview

PALVEX follows a delivery from the warehouse rack to the sealed truck. A forklift collects pallets, a planner searches the truck floor for a layout that fits, and an overhead hoist rearranges the load one pallet at a time.

Its signature scenario is a small puzzle. Three long pallets already lie across a truck, and a fourth is waiting on the dock. It does not fit, until the planner finds the arrangement that takes all four.

The application runs entirely in the browser. There is no server and no account: the board is saved in local storage. Runs, drivers, vehicles, and prices are **sample data**. The visual concept was inspired by a logistics dashboard shown in an Instagram reel; the code, the 3D models, the brand, and the copy were made for this project.

## Project Objectives

- Make a load plan understandable at a glance by showing it in space rather than in a table.
- Connect every figure on screen to a real calculation: fit, weight, floor use, distance, and cost.
- Keep business rules independent from the interface, so they can be tested on their own.
- Deliver a detailed 3D scene that stays fluid on integrated graphics and usable on a phone.

## Features

| Page | What it does |
| --- | --- |
| **Tour** | A scroll-driven opening. Scrolling moves the camera, the forklift, the proposed plan, and the hoist. |
| **Operations** | Four loading bays and a dispatch board. Create, duplicate, archive, and restore runs. |
| **Warehouse** | Pick a pallet from a rack and preview the forklift's trip to the dock, with play, pause, and scrubbing. Four cameras and a truck arrival preview. |
| **Planner** | Drag pallets on the truck floor, compare two proposed plans, play the hoist sequence, and seal the truck. Five cameras. |
| **Manifest** | Check pallets by ID, confirm loading, report issues, search, filter, add, remove, and import or export CSV. |
| **Route** | A map of the stops with estimated distances and arrival times. Reorder stops or sort them by shortest distance. |
| **Fleet** | Three vehicles, seen from the side or as floor plans loaded with the current manifest. |
| **Costs** | A quote per vehicle, counting every trip it would need, with revenue and margin. |

Behind these pages:

- **Load planning.** A depth-first search with a fixed budget places pallets in corners, respects the payload and box height, and prefers plans where no pallet blocks an earlier stop.
- **Safe move ordering.** The hoist sequence never sets a pallet down on another. When every target is blocked, the planner looks for the shortest way out through the dock.
- **Direct manipulation.** Dragged pallets snap to walls and neighbours, turn red where they do not fit, and can be pulled off the truck.
- **Undo and redo** for changes to the board, up to 40 steps.
- **Day and night lighting**, zoom, orbit, and fullscreen.
- **Printable floor plan** with the pallet list.

## Technologies Used

| Technology | Version | Role |
| --- | --- | --- |
| [Angular](https://angular.dev) | 22.3 | Standalone, zoneless components with signals and lazy routes |
| [Vite](https://vite.dev) | 8.4 | Development server and production build |
| [Analog Vite plugin](https://analogjs.org) | 3.2 | Angular compilation inside Vite |
| [Three.js](https://threejs.org) | 0.187 | 3D rendering |
| [Angular Three](https://angularthree.org) | 5.1 | Three.js canvas and render loop for Angular |
| [GSAP](https://gsap.com) with ScrollTrigger | 3.15 | Timelines, transitions, and scroll progress |
| TypeScript | 6.0 | Strict typing, templates included |
| [Vitest](https://vitest.dev) | 5.1 | Unit tests |
| Onest and Sometype Mono | 5.3 (Fontsource) | Self-hosted typefaces |

## UI/UX Design

- **Light desk, dark stage.** Controls sit on quiet white panels, so attention goes to the 3D view.
- **Colour carries meaning.** Orange marks the current action. Each drop-off has its own colour, shared by the pallets, floor plans, tables, and map.
- **Preview before commitment.** A proposed plan first appears as glass boxes inside the truck. The board changes only once the sequence has finished.
- **Two typefaces, two jobs.** Onest for reading; Sometype Mono for IDs, docks, and plates.
- **More than one way in.** Everything a drag can do is also available through buttons: nudge, turn, place, and return to the dock.
- **Accessibility.** Labelled controls, visible focus, native dialogs, status announcements, and support for `prefers-reduced-motion`.

## Project Architecture

```mermaid
flowchart LR
  V["Views and UI<br/>src/app/views, ui"] --> B["BoardStore<br/>runs, pallets, history"]
  V --> S["StageService<br/>cameras, playback, selection"]
  B --> D["Domain<br/>packing, moves, route, costs, CSV"]
  S --> D
  B --> G["StageComponent<br/>render loop, pointer"]
  S --> G
  G --> W["FloorWorld and BayWorld"]
  W --> M["Models and materials<br/>src/app/three"]
  B <--> L[("localStorage")]
```

- **`domain`** holds the rules in plain TypeScript, with no Angular or Three.js import.
- **`core`** holds the state. `BoardStore` owns the data, and `StageService` owns what the scene is asked to show.
- **`scene`** turns state into poses. The forklift trip and the hoist lift are pure functions of progress, which is why they can be scrubbed and tested.
- **`three`** builds every model from code. The project contains no imported 3D files.
- **One canvas** is moved between pages instead of being created again.

## Installation

**Requirements:** [Node.js](https://nodejs.org) 24.15 or later in the 24 series (22.22.3 or later in the 22 series also works), npm, and a browser with WebGL 2.

From the project folder:

```bash
npm install
```

## Getting Started

```bash
npm run dev
```

Then open `http://localhost:5345`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create the production build in `dist` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the unit tests |
| `npm run typecheck` | Check the code and templates with the Angular compiler |

**A quick first try:** open **Operations**, choose **Try the late pallet**, then **Compare plans** and **Rearrange pallets**.

### CSV format

The manifest imports the same columns it exports. The stop must belong to the open run.

```csv
id,cargo,stop,length_cm,width_cm,height_cm,weight_kg
XL-01,Countertops,Nabeul,205,120,80,140
```

## Project Structure

```text
palvex/
├── docs/                  Screenshots and preview video
├── public/                Favicon
├── src/
│   ├── main.ts            Bootstrap, router, fonts
│   ├── styles/            Tokens, base, controls, print
│   └── app/
│       ├── app.routes.ts  Lazy routes
│       ├── core/          Board store, stage, canvas host, toasts, pictures
│       ├── domain/        Model, packing, moves, route, costs, CSV, samples
│       ├── scene/         Canvas, render loop, camera, worlds, motion, tour
│       ├── three/         Truck, forklift, racks, pallets, materials, textures
│       ├── ui/            Header, viewport, player, floor plan, dialog, icons
│       └── views/         One component per page
├── tests/                 Domain and motion tests
├── index.html
├── vite.config.ts
└── tsconfig.json
```

## Configuration

No environment variables or keys are needed.

| Setting | Location |
| --- | --- |
| Development and preview port (`5345`) | `vite.config.ts` |
| Sample vehicles, runs, and prices | `src/app/domain/sample.ts` |
| Towns, depot, average speed, and road factor | `src/app/domain/route.ts` |
| Pallet limit, docks, and racks | `src/app/domain/model.ts` |
| Colours, spacing, and typefaces | `src/styles/tokens.css` |
| 3D materials and palette | `src/app/three/materials.ts` |

Routes use the URL hash, so the `dist` folder can be served by any static host without rewrite rules. **Reset sample data** on the Operations page restores the original board.

## Screenshots & Preview

| Warehouse | Follow camera |
| --- | --- |
| ![Warehouse floor with racks, docks, and the forklift path](docs/screenshots/warehouse.jpg) | ![The forklift carrying a pallet](docs/screenshots/forklift.jpg) |

| Comparing plans | Hoist sequence |
| --- | --- |
| ![A proposed plan drawn as glass boxes in the truck](docs/screenshots/compare.jpg) | ![The hoist rearranging pallets](docs/screenshots/hoist.jpg) |

| Operations | Manifest |
| --- | --- |
| ![Loading bays and dispatch board](docs/screenshots/operations.jpg) | ![Cargo manifest with the checking desk](docs/screenshots/manifest.jpg) |

| Route | Costs |
| --- | --- |
| ![Delivery route on a map](docs/screenshots/route.jpg) | ![Trip quotes per vehicle](docs/screenshots/costs.jpg) |

| Night lighting | Phone |
| --- | --- |
| ![The warehouse at night](docs/screenshots/night.jpg) | ![Four pages on a phone](docs/screenshots/phone.jpg) |

## Video Presentation

A 35-second screen recording covers the opening tour and the late pallet scenario, from the comparison to the sealed truck:

**[Watch the preview](docs/preview.mp4)** (MP4, 1280 × 720, no sound)

## Performance & Optimization

- **Rendering on demand.** Frames are drawn only while something moves. A still scene costs nothing.
- **Few draw calls.** Model parts are merged by material, and the rack stock is instanced.
- **Shadows refreshed when needed**, not while only the camera moves.
- **Costly shading kept small.** Floors, racks, and cartons use a light material; reflections are reserved for paint, metal, rubber, and glass.
- **Adaptive resolution.** The pixel ratio is capped at 1.75 and drops when frames run long.
- **Parallel shader compilation** before the first frame, where the browser supports it.
- **Lazy pages and split vendor bundles.** The Three.js chunk is about 189 kB compressed.

On the development machine, in Microsoft Edge at 1440 × 900, the warehouse ran at 65 to 76 frames per second during a transfer. Results vary with hardware.

## Responsive Design

| Width | Layout |
| --- | --- |
| Above 980 px | 3D view and side panel next to each other |
| 801 to 980 px | Side panel below the 3D view |
| 800 px and below | Navigation moves to a bar at the bottom of the screen |

Camera shots are described by what must fit in the frame, so the same subject stays visible in portrait and landscape. On touch screens a vertical swipe scrolls the page, and **Position** mode lets a finger move pallets. The layout was checked in emulated viewports of 390 × 844, 820 × 1180, 1280 × 800, and 1440 × 900.

## Security

- **No backend, no tracking, no third-party requests.** Fonts and code are served with the application, and data stays in the visitor's browser.
- **Saved data is checked** before use. A board with an unexpected shape is replaced by the sample.
- **CSV import is limited** in size and row count, and every ID, dimension, and weight is validated.
- **CSV export neutralises formulas**, so a cargo name cannot run as code in a spreadsheet.
- **Text is rendered through Angular's escaping**; the project never injects raw HTML.

PALVEX has no authentication or access control. Local storage is not encrypted and should not hold confidential records.

## Future Improvements

- Stacked pallets and axle load limits
- Road distances from a routing service instead of estimates
- A shared board with user accounts and a server
- Editing vehicles and tariffs from the interface
- Barcode scanning with the device camera
- End-to-end tests in the repository

PALVEX is a planning demonstration. Check real clearances, weights, and securing rules before loading a vehicle.

## Author

Dhia Eddine Saied - Full Stack Developer and UI/UX Designer

* GitHub: [@dhiasaied](https://github.com/dhiasaied)
* LinkedIn: [saied-dhia](https://www.linkedin.com/in/saied-dhia)
* TikTok: [@devdhia](https://www.tiktok.com/@devdhia)

## License

© Dhia Eddine Saied — All Rights Reserved.
