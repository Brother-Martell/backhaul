import { routeDistanceMeters } from "./osrm.js";

const MAX_DETOUR_M    = 8000;   // 8 km max acceptable detour — tune live during demo
const FUEL_L_PER_KM   = 0.42;   // heavy truck fuel burn — tune
const FUEL_PRICE_JMD  = 230;    // per litre at the pump — tune to today's price
const PLATFORM_FEE    = 0.15;   // 15% commission

// which cargo each vehicle can physically backhaul
const VEHICLE_FIT = {
  flatbed: ["rebar", "lumber", "steel", "pallets", "blocks", "hardware"],
  tipper:  ["aggregate", "sand", "gravel", "marl", "fill"],
  mixer:   [],                  // a wet drum can't carry dry goods back
  box:     ["hardware", "tools", "boxed", "supplies"]
};

const overlap = (aFrom, aTo, bFrom, bTo) =>
  new Date(aFrom) <= new Date(bTo) && new Date(bFrom) <= new Date(aTo);

export async function findMatches(trip, shipments) {
  const B = [trip.origin_lng, trip.origin_lat];
  const A = [trip.dest_lng,   trip.dest_lat];
  const base = await routeDistanceMeters([B, A]);   // the empty leg

  const matches = [];
  for (const s of shipments) {
    if (s.status !== "open") continue;

    // cheap filters first — skip the routing call when they fail
    if (!(VEHICLE_FIT[trip.vehicle_type] || []).includes(s.cargo_type)) continue;
    if (s.load_units > trip.available_units) continue;
    if (!overlap(trip.depart_from, trip.depart_to, s.ready_from, s.ready_to)) continue;

    // the one routing call that decides the match
    const P = [s.pickup_lng, s.pickup_lat];
    const D = [s.drop_lng,   s.drop_lat];
    let via;
    try { via = await routeDistanceMeters([B, P, D, A]); }
    catch { continue; }

    const detour_m = via.distance - base.distance;
    if (detour_m > MAX_DETOUR_M) continue;   // shipment was NOT on the way

    // economics
    const detour_km       = detour_m / 1000;
    const detour_fuel_jmd = detour_km * FUEL_L_PER_KM * FUEL_PRICE_JMD;
    const gross           = s.offer_price - detour_fuel_jmd;
    const platform_cut    = gross * PLATFORM_FEE;
    const truck_earnings  = gross - platform_cut;

    matches.push({
      shipment: s,
      detour_m: Math.round(detour_m),
      base_geometry: base.geometry,     // grey empty leg on the map
      via_geometry:  via.geometry,      // green productive route on the map
      truck_earnings_jmd: Math.round(truck_earnings),
      detour_fuel_jmd:    Math.round(detour_fuel_jmd),
      platform_cut_jmd:   Math.round(platform_cut)
    });
  }

  // best match = least detour, then most earnings
  return matches.sort((x, y) =>
    x.detour_m - y.detour_m || y.truck_earnings_jmd - x.truck_earnings_jmd);
}