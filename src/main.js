import './styles.css';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { supabase } from './supabaseClient.js';
import { watchForMatches } from './realtime.js';

// --- map: centre on the Highway 2000 corridor (Portmore -> May Pen) ---
const map = L.map('map').setView([17.96, -77.05], 10);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '\u00A9 OpenStreetMap',
}).addTo(map);

// keep handles to what we draw so we can clear it between matches
let layers = [];
function clearMap() {
  layers.forEach((l) => map.removeLayer(l));
  layers = [];
}

// --- draw a route; flips OSRM [lng,lat] to Leaflet [lat,lng] ---
function drawRoute(geojson, color, weight) {
  const latlngs = geojson.coordinates.map(([lng, lat]) => [lat, lng]);
  const line = L.polyline(latlngs, { color, weight }).addTo(map);
  layers.push(line);
  return line;
}

// small circle markers (no icon assets needed, unlike L.marker)
function drawStop(lng, lat, color, label) {
  const m = L.circleMarker([lat, lng], {
    radius: 7, color, fillColor: color, fillOpacity: 1, weight: 2,
  }).addTo(map).bindTooltip(label, { permanent: false });
  layers.push(m);
}

// --- toast ---
function toast(msg, warn) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast' + (warn ? ' warn' : '');
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (el.hidden = true), 4500);
}

// --- match card (docket) + Accept ---
let currentMatch = null;
function showMatchCard(trip, match) {
  currentMatch = { trip, match };
  const s = match.shipment;
  const el = document.getElementById('card');
  el.innerHTML =
    '<div class="docket-head"><span class="tag">Match // backhaul found</span></div>' +
    '<div class="docket-perf"></div>' +
    '<div class="docket-body">' +
      '<div class="docket-row"><span class="k">Shipper</span><span class="v">' + s.shipper + '</span></div>' +
      '<div class="docket-row"><span class="k">Cargo</span><span class="v">' + s.load_units + ' \u00D7 ' + s.cargo_type + '</span></div>' +
      '<div class="docket-row"><span class="k">Detour</span><span class="v">' + (match.detour_m / 1000).toFixed(1) + ' km</span></div>' +
      '<div class="docket-row"><span class="k">Truck earns</span><span class="v big">J$' + match.truck_earnings_jmd.toLocaleString() + '</span></div>' +
      '<button id="accept" class="btn btn-primary btn-block" style="margin-top:16px;">Accept match</button>' +
    '</div>';
  el.hidden = false;
  document.getElementById('accept').onclick = acceptMatch;
}

// --- the three writes from Step 5 ---
async function acceptMatch() {
  const { trip, match } = currentMatch;
  await supabase.from('trips').update({ status: 'matched' }).eq('id', trip.id);
  await supabase.from('shipments').update({ status: 'matched' }).eq('id', match.shipment.id);
  await supabase.from('matches').insert({
    trip_id: trip.id,
    shipment_id: match.shipment.id,
    detour_m: match.detour_m,
    truck_earnings_jmd: match.truck_earnings_jmd,
    status: 'accepted',
  });
  toast('Match accepted \u2014 driver notified');
  document.getElementById('card').hidden = true;
}

// --- go live ---
watchForMatches({
  onMatch: (trip, match) => {
    clearMap();
    const empty = drawRoute(match.base_geometry, '#B4B2A9', 5);   // grey empty leg
    const full  = drawRoute(match.via_geometry, '#0F6E56', 5);    // green productive route
    const s = match.shipment;
    drawStop(s.pickup_lng, s.pickup_lat, '#F2A100', 'Pickup: ' + s.shipper);
    drawStop(s.drop_lng, s.drop_lat, '#0F6E56', 'Dropoff');
    map.fitBounds(full.getBounds(), { padding: [60, 60] });
    showMatchCard(trip, match);
    toast('Backhaul found: ' + s.shipper);
  },
  onNoMatch: (shipment) => toast(shipment.shipper + ': no truck heading that way', true),
});

console.log('BackHaul dispatcher live \u2014 waiting for shipments\u2026');