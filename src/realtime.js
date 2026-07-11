import { supabase } from './supabaseClient.js';
import { findMatches } from './match.js';

// Call this ONCE when the dispatcher / map view loads.
// Returns a stop() function you can call to unsubscribe.
export function watchForMatches({ onMatch, onNoMatch }) {
  const channel = supabase
    .channel('shipment-inserts')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'shipments' },
      async (payload) => {
         console.log('NEW SHIPMENT RECEIVED:', payload.new);
        const newShipment = payload.new;

        const { data: trips, error } = await supabase
          .from('trips')
          .select('*')
          .eq('status', 'open');

        if (error || !trips?.length) {
          onNoMatch(newShipment);
          return;
        }

        for (const trip of trips) {
          const matches = await findMatches(trip, [newShipment]);
          if (matches.length > 0) {
            onMatch(trip, matches[0]);
            return;
          }
        }

        onNoMatch(newShipment);
      }
    )
    .subscribe((status) => console.log('realtime status:', status));

  return () => supabase.removeChannel(channel);
}