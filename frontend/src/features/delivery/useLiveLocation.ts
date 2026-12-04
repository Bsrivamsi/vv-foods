import { useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { SIMULATE_GPS } from '../../lib/env';
import type { LatLng } from '../../lib/geo';

/**
 * While `active`, shares the rider's position into rider_locations about every 10 s.
 * With VITE_SIMULATE_GPS=true it simulates the ride from the restaurant to the customer (desktop GPS would be elsewhere).
 */
export function useLiveLocation(opts: { active: boolean; orderId: string | null; from: LatLng | null; to: LatLng | null; startedAt: string | null }) {
  const { active, orderId, from, to, startedAt } = opts;
  const [pos, setPos] = useState<LatLng | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [lastSent, setLastSent] = useState<Date | null>(null);
  const latest = useRef<LatLng | null>(null);

  useEffect(() => {
    if (!active || !orderId) return;
    setErr(null);
    let watchId: number | null = null;
    const demo = SIMULATE_GPS;

    const simulate = () => {
      if (!from || !to) return null;
      const t0 = startedAt ? new Date(startedAt).getTime() : Date.now();
      const f = Math.min(0.95, (Date.now() - t0) / (3 * 60e3)); // reach ~95% in 3 min
      const wobble = Math.sin(Date.now() / 7000) * 0.0006;
      return { lat: from.lat + (to.lat - from.lat) * f + wobble, lng: from.lng + (to.lng - from.lng) * f - wobble };
    };

    if (!demo && 'geolocation' in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (p) => { latest.current = { lat: p.coords.latitude, lng: p.coords.longitude }; setPos(latest.current); },
        (e) => setErr(e.code === 1 ? 'Location permission denied — customers cannot see you on the map.' : 'Waiting for GPS…'),
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
      );
    } else if (!demo) {
      setErr('This device does not support location sharing.');
    }

    const send = async () => {
      const p = demo ? simulate() : latest.current;
      if (!p) return;
      if (demo) setPos(p);
      try { await api.pushLocation(p.lat, p.lng, orderId); setLastSent(new Date()); } catch { /* retry next tick */ }
    };
    void send();
    const t = setInterval(send, 10_000);
    return () => { clearInterval(t); if (watchId != null) navigator.geolocation.clearWatch(watchId); };
  }, [active, orderId, from?.lat, from?.lng, to?.lat, to?.lng, startedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  return { pos, err, lastSent };
}
