const OSRM = "https://router.project-osrm.org";

// coords: array of [lng, lat] in travel order. OSRM wants lng,lat — NOT lat,lng.
export async function routeDistanceMeters(coords) {
  const path = coords.map(([lng, lat]) => `${lng},${lat}`).join(";");
  const url = `${OSRM}/route/v1/driving/${path}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.code !== "Ok") throw new Error(`OSRM error: ${data.code}`);
  return {
    distance: data.routes[0].distance,   // metres
    duration: data.routes[0].duration,   // seconds
    geometry: data.routes[0].geometry    // GeoJSON LineString — draw this on the map
  };
}