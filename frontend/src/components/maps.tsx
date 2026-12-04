import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import { Circle, MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import type { LatLng } from '../lib/geo';

// Emoji/HTML markers avoid Leaflet's default PNG icons (which break under bundlers).
const pin = (emoji: string, bg: string) => L.divIcon({
  className: '',
  html: `<div style="background:${bg};width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.35);border:2px solid #fff"><span style="transform:rotate(45deg);font-size:18px">${emoji}</span></div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 36],
});
export const icons = {
  home: pin('🏠', '#8a1830'),
  restaurant: pin('🍛', '#f98307'),
  rider: L.divIcon({
    className: '',
    html: '<div style="background:#16a34a;width:40px;height:40px;border-radius:9999px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 6px rgba(22,163,74,.25);border:2px solid #fff;font-size:20px">🛵</div>',
    iconSize: [40, 40], iconAnchor: [20, 20],
  }),
};

const TILE = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function Recenter({ center, zoom }: { center: LatLng; zoom?: number }) {
  const map = useMap();
  useEffect(() => { map.setView([center.lat, center.lng], zoom ?? map.getZoom(), { animate: true }); }, [center.lat, center.lng, zoom, map]);
  return null;
}

function ClickToMove({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

/** Address picker: drag the pin or tap the map. Shows the delivery radius around the restaurant. */
export function MapPicker({ value, onChange, restaurant, radiusKm, className = 'h-64' }: {
  value: LatLng; onChange: (p: LatLng) => void; restaurant: LatLng; radiusKm: number; className?: string;
}) {
  const handlers = useMemo(() => ({
    dragend(e: L.LeafletEvent) {
      const ll = (e.target as L.Marker).getLatLng();
      onChange({ lat: ll.lat, lng: ll.lng });
    },
  }), [onChange]);
  return (
    <div className={`overflow-hidden rounded-2xl border ${className}`}>
      <MapContainer center={[value.lat, value.lng]} zoom={15} className="h-full w-full" scrollWheelZoom={false}>
        <TileLayer url={TILE} attribution={ATTR} />
        <Recenter center={value} />
        <ClickToMove onPick={onChange} />
        <Circle center={[restaurant.lat, restaurant.lng]} radius={radiusKm * 1000} pathOptions={{ color: '#8a1830', weight: 1, fillOpacity: 0.04 }} />
        <Marker position={[restaurant.lat, restaurant.lng]} icon={icons.restaurant} />
        <Marker position={[value.lat, value.lng]} icon={icons.home} draggable eventHandlers={handlers} />
      </MapContainer>
    </div>
  );
}

function FitBounds({ points }: { points: LatLng[] }) {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join('|');
  useEffect(() => {
    if (points.length >= 2) map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])), { padding: [40, 40], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

/** Live tracking map: restaurant, customer and (if known) the rider. */
export function TrackingMap({ restaurant, customer, rider, className = 'h-72' }: {
  restaurant: LatLng; customer: LatLng; rider?: LatLng | null; className?: string;
}) {
  const pts = [restaurant, customer, ...(rider ? [rider] : [])];
  return (
    <div className={`overflow-hidden rounded-2xl border ${className}`}>
      <MapContainer center={[customer.lat, customer.lng]} zoom={14} className="h-full w-full" scrollWheelZoom={false}>
        <TileLayer url={TILE} attribution={ATTR} />
        <FitBounds points={pts} />
        <Marker position={[restaurant.lat, restaurant.lng]} icon={icons.restaurant} />
        <Marker position={[customer.lat, customer.lng]} icon={icons.home} />
        {rider && (
          <>
            <Polyline positions={[[rider.lat, rider.lng], [customer.lat, customer.lng]]} pathOptions={{ color: '#16a34a', dashArray: '6 8', weight: 3 }} />
            <Marker position={[rider.lat, rider.lng]} icon={icons.rider} />
          </>
        )}
      </MapContainer>
    </div>
  );
}
