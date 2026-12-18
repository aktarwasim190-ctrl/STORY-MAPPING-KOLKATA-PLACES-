# Explore Kolkata — 3D Story Map

A Web GIS portfolio project by Sk Wasim Aktar. Explore the original 41 places with an interactive 2D map and an optional building-extrusion 3D view, including a WebGL-independent rendering mode.

## Use
- Search by place name, category or area; click a marker or move through a filtered collection.
- Select **3D city** to tilt and rotate the map. Focus and overview controls restore the selected place or fit the visible collection.
- Select **2D** to return to Leaflet; use its Street / Dark layer controls.
- Navigating between places requests a road route from OSRM. If routing is unavailable, the interface labels the straight-line connection. The estimates are illustrative, not real-time traffic data.
- Copy a place link for sharing. The site is responsive and requires no API key.

## Data and services
- Original place catalogue (41 places), retained in `places.js`; original descriptions, times and coordinates have not been independently field-verified.
- Map data © OpenStreetMap contributors. 2D tiles: OpenStreetMap / CARTO. 3D: MapLibre GL JS 4.7.1 with OpenFreeMap Liberty / OpenMapTiles. The compatibility mode projects actual vector-tile building footprints and heights onto a Canvas 2D surface. Building heights depend on mapped or estimated data and detail varies with coverage; not photogrammetric models.
- Photography from Wikimedia Commons search, with file-page/artist/license attribution when available. Automatic results can depict related views; no generic photograph is used as a replacement when a result fails.
- OSRM public route service. External services and WebGL availability determine whether a view loads.

No signup, paid token, analytics or backend is required. The older compressed payload files retain the original version; the current app uses readable HTML, CSS and JavaScript modules served statically by GitHub Pages.
