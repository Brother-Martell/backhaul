import './styles.css';
import { supabase } from './supabaseClient.js';

// Preset towns along the Highway 2000 corridor -> coordinates.
// A hardware store picks a town; we store the lng/lat the engine needs.
const TOWNS = {
  'Portmore':     { lng: -76.880, lat: 17.950 },
  'Spanish Town': { lng: -76.957, lat: 17.991 },
  'Old Harbour':  { lng: -77.107, lat: 17.941 },
  'May Pen':      { lng: -77.230, lat: 17.965 },
  'Mandeville':   { lng: -77.507, lat: 18.041 },
  'Kingston':     { lng: -76.792, lat: 17.968 },
  'Ocho Rios':    { lng: -77.103, lat: 18.407 },
};

// fill the two town dropdowns
const pickupSel = document.getElementById('pickup');
const dropSel   = document.getElementById('drop');
for (const town of Object.keys(TOWNS)) {
  pickupSel.add(new Option(town, town));
  dropSel.add(new Option(town, town));
}
pickupSel.value = 'Old Harbour';
dropSel.value   = 'May Pen';

const msg = document.getElementById('msg');
function showError(text) {
  msg.textContent = text;
  msg.className = 'form-msg err';
  msg.hidden = false;
}

document.getElementById('post').addEventListener('click', postShipment);

async function postShipment() {
  const shipper = document.getElementById('shipper').value.trim();
  const cargo   = document.getElementById('cargo').value;
  const load    = Number(document.getElementById('load').value);
  const offer   = Number(document.getElementById('offer').value);
  const pickup  = pickupSel.value;
  const drop    = dropSel.value;
  const hours   = Number(document.getElementById('window').value);

  // validation
  if (!shipper)          return showError('Add a company name.');
  if (!load || load < 1) return showError('Load size must be at least 1.');
  if (pickup === drop)   return showError('Pick-up and drop-off must be different towns.');

  const p = TOWNS[pickup];
  const d = TOWNS[drop];
  const now = new Date();
  const readyTo = new Date(now.getTime() + hours * 3600 * 1000);

  const { error } = await supabase.from('shipments').insert({
    shipper,
    cargo_type: cargo,
    load_units: load,
    pickup_lng: p.lng, pickup_lat: p.lat,
    drop_lng:   d.lng, drop_lat:   d.lat,
    ready_from: now.toISOString(),
    ready_to:   readyTo.toISOString(),
    offer_price: offer,
    status: 'open',
  });

  if (error) {
    showError('Could not post: ' + error.message);
    return;
  }

  // success state
  document.getElementById('s-shipper').textContent = shipper;
  document.getElementById('s-cargo').textContent   = load + ' units of ' + cargo;
  document.getElementById('s-route').textContent   = pickup + ' \u2192 ' + drop;
  document.getElementById('s-offer').textContent   = 'J$' + offer.toLocaleString();
  document.getElementById('form-card').hidden = true;
  document.getElementById('success-card').hidden = false;
}

document.getElementById('another').addEventListener('click', () => {
  document.getElementById('success-card').hidden = true;
  document.getElementById('form-card').hidden = false;
  msg.hidden = true;
});