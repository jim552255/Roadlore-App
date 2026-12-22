import type { RoutePreset } from "../shared/types";

/**
 * Real-world highway GPS coordinate corridors for Preview / Test Drive mode.
 * No landmark text or story data is hardcoded here — narrations are always fetched
 * live from Gemini + Google Maps grounding for the car's current coordinates.
 */
export const ROUTE_PRESETS: RoutePreset[] = [
  {
    id: "pch-big-sur",
    name: "Pacific Coast Highway",
    corridor: "CA-1 South · Monterey to Big Sur",
    region: "California",
    defaultSpeedMph: 45,
    waypoints: [
      { lat: 36.5182, lng: -121.9369 },
      { lat: 36.4735, lng: -121.9261 },
      { lat: 36.4258, lng: -121.9163 },
      { lat: 36.3715, lng: -121.9017 },
      { lat: 36.3119, lng: -121.8842 },
      { lat: 36.2704, lng: -121.8081 },
      { lat: 36.2356, lng: -121.7661 },
      { lat: 36.1583, lng: -121.6716 },
    ],
  },
  {
    id: "glenwood-canyon",
    name: "Glenwood Canyon",
    corridor: "I-70 West · Colorado River Gorge",
    region: "Colorado",
    defaultSpeedMph: 55,
    waypoints: [
      { lat: 39.6442, lng: -107.1185 },
      { lat: 39.6194, lng: -107.1636 },
      { lat: 39.5919, lng: -107.2049 },
      { lat: 39.5665, lng: -107.2533 },
      { lat: 39.5554, lng: -107.2912 },
      { lat: 39.5492, lng: -107.3268 },
    ],
  },
  {
    id: "blue-ridge",
    name: "Blue Ridge Parkway",
    corridor: "Milepost 355–385 · Asheville Ridge",
    region: "North Carolina",
    defaultSpeedMph: 42,
    waypoints: [
      { lat: 35.7647, lng: -82.2651 },
      { lat: 35.7166, lng: -82.3137 },
      { lat: 35.6769, lng: -82.3693 },
      { lat: 35.6227, lng: -82.4384 },
      { lat: 35.5882, lng: -82.4848 },
      { lat: 35.5529, lng: -82.5179 },
    ],
  },
  {
    id: "route-66-az",
    name: "Historic Route 66",
    corridor: "Flagstaff to Williams Corridor",
    region: "Arizona",
    defaultSpeedMph: 55,
    waypoints: [
      { lat: 35.1983, lng: -111.6513 },
      { lat: 35.2225, lng: -111.7486 },
      { lat: 35.2412, lng: -111.8602 },
      { lat: 35.2528, lng: -111.9818 },
      { lat: 35.2495, lng: -112.1910 },
    ],
  },
  {
    id: "i5-patterson-grapevine",
    name: "Interstate 5 (Central Valley)",
    corridor: "I-5 South · Patterson to Grapevine Truck Stop",
    region: "California",
    defaultSpeedMph: 70,
    waypoints: [
      { lat: 37.4547, lng: -121.1790 }, // I-5 at Patterson
      { lat: 37.3145, lng: -121.1190 }, // Newman / Orestimba Rd
      { lat: 37.0970, lng: -121.0235 }, // Santa Nella
      { lat: 37.0495, lng: -120.9715 }, // I-5 near Volta / SR-152
      { lat: 36.8540, lng: -120.8220 }, // Hamburg Farms / Merced–Fresno line
      { lat: 36.6395, lng: -120.6295 }, // Panoche Rd (Firebaugh)
      { lat: 36.4250, lng: -120.3800 }, // Cantua Creek / CA-33
      { lat: 36.2545, lng: -120.2395 }, // Harris Ranch / W Dorris Ave (Coalinga)
      { lat: 36.0040, lng: -119.9610 }, // Kettleman City / CA-41
      { lat: 35.6163, lng: -119.7010 }, // Lost Hills / CA-46
      { lat: 35.4025, lng: -119.4830 }, // Buttonwillow
      { lat: 35.3532, lng: -119.3420 }, // Stockdale Hwy (west of Bakersfield)
      { lat: 35.2675, lng: -119.2470 }, // Taft Hwy / SR-119
      { lat: 35.1060, lng: -119.0260 }, // Southern San Joaquin Valley approach
      { lat: 35.0139, lng: -118.9542 }, // I-5 / CA-99 Wheeler Ridge junction
      { lat: 34.9861, lng: -118.9481 }, // Grapevine truck stop (Laval Rd / Petro Wheeler Ridge)
    ],
  },
];

export const TOPIC_ARTWORK = {
  idle: "/src/assets/images/hero_highway_dawn_1797969793394.jpg",
  Buildings: "/src/assets/images/topic_architecture_1797969795175.jpg",
  "Land & Nature": "/src/assets/images/topic_landscape_1797969796016.jpg",
  History: "/src/assets/images/topic_history_1797969797632.jpg",
  "Local Landmark": "/src/assets/images/hero_highway_dawn_1797969793394.jpg",
} as const;
