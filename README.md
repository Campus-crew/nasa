# NASA Image Viewer

An optimized large image viewing system built with React, designed to handle extremely large images (42K+ pixels) using a tiling system similar to Google Maps.

## Features

- **Viewport-based rendering**: Renders only the visible image segments
- **Progressive quality**: Smooth transition between low-res (10K) and high-res (42K) sources with alpha blending in the 0.4–0.6 scale range
- **Zoom and pan**: Intuitive navigation with drag-to-pan and zoom via mouse wheel or buttons
- **Controlled zoom animations**: Wheel zoom is instant (no animation) for responsiveness; button zoom uses a smooth ease-in-out animation (200ms)
- **Buffer preloading**: Loads tiles with a +5 tile buffer in all directions for smooth panning
- **Memory efficient**: Only necessary tiles are generated and cached
- **Real-time metrics**: Info panel shows active tiles, zoom level, and visible area

## Architecture

### Core Components

- **ImageViewer**: Main component managing viewport state and user interactions
- **ViewportManager**: Calculates which tiles are visible based on current viewport
- **SimpleTileManager**: Dynamically creates tiles on-the-fly from low/high resolution images with progressive blending
- **Controls**: Zoom and navigation controls
- **InfoPanel**: Real-time display of viewer statistics

### Tiling System

Tiles are 512×512 pixels. Tiles are generated in the browser from two base images stored in `public/media/`:

- Low resolution: `Hubble_M31Mosaic_2025_10552x2468_*.jpg` (fast, used when zoomed out)
- High resolution: `Hubble_M31Mosaic_2025_42208x9870_*.jpg` (detailed, used when zoomed in)

When scaling between 0.4 and 0.6, tiles blend from low-res to high-res for a smooth quality transition.

## Installation

```bash
npm install
```

## Assets

Place the source images in `public/media/` (already included in this repository):

- `public/media/Hubble_M31Mosaic_2025_10552x2468_*.jpg`
- `public/media/Hubble_M31Mosaic_2025_42208x9870_*.jpg`

## Development

```bash
npm start
```

Opens the application at http://localhost:3000

## Usage

- **Zoom (mouse wheel)**: Instant zoom without animation for responsiveness
- **Zoom (buttons +/−)**: Smooth ease-in-out animation (200ms), zooming around the viewport center
- **Pan**: Click and drag to move around the image
- **Controls**: Use the buttons in the top-right corner for zoom and reset
- **Info Panel**: View current zoom level, position, and performance metrics

## Performance Optimization

The system implements several optimizations:
- Renders only visible tiles plus a +5 tile buffer around the viewport
- Progressive low→high resolution blending between 0.4–0.6 scale
- On-the-fly tile creation via Canvas from the base images (no build-time tiling)
- Lightweight caching to avoid redundant tile work

## File Structure

```
src/
├── components/
│   └── ImageViewer/
│       ├── ImageViewer.js      # Main viewer component
│       ├── ViewportManager.js  # Viewport calculations (+5 tile buffer)
│       ├── SimpleTileManager.js# Dynamic tile creation with progressive blending
│       ├── Controls.js         # Navigation controls (buttons use animated zoom)
│       └── InfoPanel.js        # Performance metrics
├── App.js
└── index.js

scripts/
└── generateTiles.js            # (Optional/legacy) tile metadata script; not required at runtime

public/
└── media/                      # Source images (low/high resolution JPEGs)
