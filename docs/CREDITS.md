# Source notes and credits

## Geography

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The adapted map dataset in `public/assets/map/urbiztondo.geojson` and geographic place records in `database/sundan.sql` are provided under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep the attribution visible. Distribute the adapted geographic data and retain this notice with the project. Avoid publishing any user or receipt data alongside the map.

The pilot uses an [OpenStreetMap XML extract](https://api.openstreetmap.org/api/0.6/map?bbox=120.316,16.653,120.328,16.663) from the area bounded by 120.316–120.328° E and 16.653–16.663° N. Some features extend beyond the export boundary. The map includes 317 building polygons, roads, paths, shore and sand. Points use OSM nodes, approximate centers or illustrative placement near the coast and highway. Pickup and drop-off positions are planning landmarks, with no claim that vehicles stop there. Named venues have no implied partnership or endorsement. Trip narratives, prices and visit dates are synthetic.

Four buildings in the bundled extract have level counts. The rest use placeholder floor counts. All displayed heights use an approximation of 3.25 m per floor plus 0.6 m. There is no elevation survey, terrain mesh, photogrammetry or routing service.

### Optional rebuild for the same area

The application already includes the built map. To update it, keep a backup of the GeoJSON and obtain a trusted OSM XML export covering the same bounds. From the project root, use Python 3 with its standard library.

```sh
python tools/build_map.py path/to/urbiztondo.osm
```

This replaces the local map file. It leaves the MySQL places and trip records unchanged. Inspect the ocean polygon, coast connections, buildings and pins in the app after a rebuild. The converter assumes a west-facing coast and a continuous shoreline. A different city needs its own bounds, coastal logic, place records, view limits and 2D projection. Public OSM services are unnecessary at runtime.

## Photography

Destination illustrations from [Unsplash](https://unsplash.com/license). These photos illustrate San Juan and Urbiztondo. They are unrelated to specific user trips or receipts. Replacing covers with licensed photos from local partners would be a separate step.

| Bundled file | Photographer and original |
| --- | --- |
| `sky.jpg` | [Beng Ragon, San Juan](https://unsplash.com/photos/tYuwRVWhQwg) |
| `dusk.jpg` | [Leandro De Torres, sunset at Urbiztondo](https://unsplash.com/photos/DFTkT5O9DHk) |
| `surf.jpg` | [Leandro De Torres, surfers at Urbiztondo](https://unsplash.com/photos/uNp-1Vrwbgs) |
| `amber.jpg` | [Leandro De Torres, golden hour](https://unsplash.com/photos/ICKw-6Ebzwk) |
| `tide.jpg` | [David Aguilar, San Juan](https://unsplash.com/photos/gplYnrE9UVk) |

The Tino and Maya avatars use the SUNDAN illustrated character board supplied in the project workspace. The app uses CSS to display the faces. Both are fictional.

## Libraries, icons and type

All assets load from this project. Retain the included license files.

- [MapLibre GL JS 5.9.0](https://github.com/maplibre/maplibre-gl-js/tree/v5.9.0) JS and CSS. See [maplibre-LICENSE.txt](../public/assets/vendor/maplibre-LICENSE.txt).
- [OpenFreeMap](https://openfreemap.org) / [OpenMapTiles](https://openmaptiles.org) packaged vector tiles (`public/assets/map-engine/map-data.js`) and [Noto Sans Regular](../public/assets/vendor/noto-sans-LICENSE.txt) (SIL Open Font License) covering San Juan & San Fernando, La Union (© OpenStreetMap contributors, ODbL 1.0).
- [Lucide](https://lucide.dev/) 1.8.0 selected paths in `public/assets/js/icons.js`. See [lucide-LICENSE.txt](../public/assets/vendor/lucide-LICENSE.txt).
- [Inter](https://rsms.me/inter/) variable Latin WOFF2 supplied through @fontsource-variable/inter 5.2.6. See [inter-LICENSE.txt](../public/assets/vendor/inter-LICENSE.txt).
- [DM Sans](https://fontsource.org/fonts/dm-sans) variable Latin WOFF2 supplied through @fontsource-variable/dm-sans 5.2.6. See [dm-sans-LICENSE.txt](../public/assets/vendor/dm-sans-LICENSE.txt).
