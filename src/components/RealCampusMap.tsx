import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { BoardingHouse } from '../types';
import { CSU_CAMPUS, formatPeso, getHouseIconAsset } from '../utils/format';

export type MapLayerMode = 'google-street' | 'google-satellite' | 'google-embed';

interface RealCampusMapProps {
  houses: BoardingHouse[];
  selectedHouseId: number | null;
  onSelectHouse?: (house: BoardingHouse) => void;
  perspective3D?: boolean;
  showHouseIllustrations?: boolean;
  layerMode?: MapLayerMode;
  pickLocation?: { lat: number; lng: number } | null;
  onPickLocation?: (lat: number, lng: number) => void;
  recenterSignal?: number;
  userCoords?: { lat: number; lng: number } | null;
  className?: string;
}

export function RealCampusMap({
  houses,
  selectedHouseId,
  onSelectHouse,
  perspective3D = false,
  showHouseIllustrations = false,
  layerMode = 'google-street',
  pickLocation = null,
  onPickLocation,
  recenterSignal = 0,
  userCoords = null,
  className = '',
}: RealCampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);

  const selectedHouse = houses.find((h) => h.id === selectedHouseId) || houses[0] || null;

  // Initialize Leaflet map centered on CSU Ampayon, Butuan City
  useEffect(() => {
    if (!containerRef.current || layerMode === 'google-embed') return;
    if (mapRef.current) return;

    const initialCenter: [number, number] = selectedHouse
      ? [selectedHouse.lat, selectedHouse.lng]
      : pickLocation
        ? [pickLocation.lat, pickLocation.lng]
        : [CSU_CAMPUS.lat, CSU_CAMPUS.lng];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 17,
      zoomControl: false,
      attributionControl: false,
    });

    const markersLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersLayer;
    routeLayerRef.current = routeLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      pickMarkerRef.current = null;
    };
  }, [layerMode]);

  // Update tile layer (Google Maps Roadmap / Hybrid Satellite with OSM fallback)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || layerMode === 'google-embed') return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl =
      layerMode === 'google-satellite'
        ? 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}'
        : 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';

    const layer = L.tileLayer(tileUrl, {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    });

    // Fallback to OpenStreetMap if Google tiles are blocked on any network
    let fallbackApplied = false;
    layer.on('tileerror', () => {
      if (fallbackApplied || !mapRef.current) return;
      fallbackApplied = true;
      map.removeLayer(layer);
      const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      });
      osm.addTo(map);
      tileLayerRef.current = osm;
    });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [layerMode]);

  // Render CSU pin, boarding house pins, and walking path
  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !markersLayer || !routeLayer || layerMode === 'google-embed') return;

    markersLayer.clearLayers();
    routeLayer.clearLayers();

    // CSU Campus Pin
    const csuIcon = L.divIcon({
      className: 'custom-map-pin',
      iconSize: [52, 60],
      iconAnchor: [26, 54],
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
          <div style="width:44px;height:44px;border-radius:999px;background:#0F7B55;border:3px solid #FFFFFF;box-shadow:0 6px 14px rgba(13,51,38,0.32);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-family:Fredoka,sans-serif;font-weight:700;font-size:13px;">
            CSU
          </div>
          <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #0F7B55;margin-top:-2px;"></div>
        </div>
      `,
    });
    L.marker([CSU_CAMPUS.lat, CSU_CAMPUS.lng], { icon: csuIcon, zIndexOffset: 500 })
      .bindTooltip('Caraga State University — Main Campus', { direction: 'top' })
      .addTo(markersLayer);

    // Optional User GPS dot
    if (userCoords) {
      const userIcon = L.divIcon({
        className: 'custom-map-pin',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        html: `<div style="width:18px;height:18px;border-radius:999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 0 0 6px rgba(37,99,235,0.25);"></div>`,
      });
      L.marker([userCoords.lat, userCoords.lng], { icon: userIcon, zIndexOffset: 450 })
        .bindTooltip('Your location', { direction: 'top' })
        .addTo(markersLayer);
    }

    // Boarding House Pins
    houses.forEach((house) => {
      const isSelected = house.id === selectedHouseId;
      const houseImg = getHouseIconAsset(house.iconVariant);

      const html = showHouseIllustrations
        ? `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:${
            isSelected ? 'scale(1.12)' : 'scale(0.95)'
          };transition:transform 0.2s;">
            <div style="padding:4px 10px;border-radius:999px;background:${
              isSelected ? '#0F7B55' : '#FFFFFF'
            };color:${isSelected ? '#FFFFFF' : '#17302A'};border:2px solid ${
              isSelected ? '#0F7B55' : '#D8E2DD'
            };box-shadow:0 4px 10px rgba(13,51,38,0.22);display:flex;align-items:center;gap:5px;font-family:Fredoka,sans-serif;font-weight:600;font-size:12px;white-space:nowrap;">
              <span style="width:7px;height:7px;border-radius:999px;background:${
                isSelected ? '#FFC531' : '#0F7B55'
              };display:inline-block;"></span>
              ${formatPeso(house.minPrice)}
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid ${
              isSelected ? '#0F7B55' : '#FFFFFF'
            };margin-top:-1px;"></div>
            <img src="${houseImg}" alt="" style="width:${isSelected ? 64 : 50}px;height:${
              isSelected ? 60 : 46
            }px;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(13,51,38,0.22));margin-top:1px;" />
          </div>
        `
        : `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:${
            isSelected ? 'scale(1.1)' : 'scale(1)'
          };transition:transform 0.2s;">
            <div style="padding:5px 11px;border-radius:999px;background:${
              isSelected ? '#0F7B55' : '#FFFFFF'
            };color:${isSelected ? '#FFFFFF' : '#17302A'};border:2px solid ${
              isSelected ? '#0F7B55' : '#0F7B55'
            };box-shadow:0 4px 12px rgba(13,51,38,0.22);display:flex;align-items:center;gap:6px;font-family:Fredoka,sans-serif;font-weight:600;font-size:13px;white-space:nowrap;">
              <span style="width:7px;height:7px;border-radius:999px;background:${
                isSelected ? '#FFC531' : house.roomsOpen > 0 ? '#14A074' : '#94A3B8'
              };display:inline-block;"></span>
              ${formatPeso(house.minPrice)}
            </div>
            <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid ${
              isSelected ? '#0F7B55' : '#FFFFFF'
            };margin-top:-1px;"></div>
          </div>
        `;

      const icon = L.divIcon({
        className: 'custom-map-pin',
        iconSize: showHouseIllustrations ? [90, 92] : [86, 38],
        iconAnchor: showHouseIllustrations ? [45, 78] : [43, 34],
        html,
      });

      const marker = L.marker([house.lat, house.lng], {
        icon,
        zIndexOffset: isSelected ? 800 : 200,
      });
      marker.on('click', () => {
        onSelectHouse?.(house);
      });
      marker.addTo(markersLayer);
    });

    // Dotted trail between selected house and CSU campus in walking view
    if (selectedHouse && showHouseIllustrations) {
      L.polyline(
        [
          [CSU_CAMPUS.lat, CSU_CAMPUS.lng],
          [selectedHouse.lat, selectedHouse.lng],
        ],
        {
          color: '#0F7B55',
          weight: 4,
          dashArray: '8 8',
          opacity: 0.78,
        }
      ).addTo(routeLayer);
    }
  }, [houses, selectedHouseId, selectedHouse, showHouseIllustrations, userCoords, layerMode]);

  // Smooth pan when selected house changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedHouse || pickLocation || layerMode === 'google-embed') return;
    map.panTo([selectedHouse.lat, selectedHouse.lng], { animate: true, duration: 0.55 });
  }, [selectedHouseId, pickLocation, layerMode]);

  // Recenter on CSU / selected house when recenter button is clicked
  useEffect(() => {
    const map = mapRef.current;
    if (!map || recenterSignal === 0 || layerMode === 'google-embed') return;
    if (pickLocation) {
      map.setView([pickLocation.lat, pickLocation.lng], 17, { animate: true });
    } else if (selectedHouse) {
      map.setView([selectedHouse.lat, selectedHouse.lng], 17, { animate: true });
    } else {
      map.setView([CSU_CAMPUS.lat, CSU_CAMPUS.lng], 16, { animate: true });
    }
  }, [recenterSignal]);

  // Owner Pick Location mode (click or drag pin on real map)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onPickLocation || layerMode === 'google-embed') return;

    const coords = pickLocation || { lat: CSU_CAMPUS.lat, lng: CSU_CAMPUS.lng };
    if (pickMarkerRef.current) {
      pickMarkerRef.current.setLatLng([coords.lat, coords.lng]);
    } else {
      const pinIcon = L.divIcon({
        className: 'custom-map-pin',
        iconSize: [48, 56],
        iconAnchor: [24, 52],
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:42px;height:42px;border-radius:999px;background:#FFC531;border:3px solid #17302A;box-shadow:0 6px 14px rgba(13,51,38,0.35);display:flex;align-items:center;justify-content:center;font-size:20px;">
              🏠
            </div>
            <div style="width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:9px solid #17302A;margin-top:-2px;"></div>
          </div>
        `,
      });
      const marker = L.marker([coords.lat, coords.lng], {
        icon: pinIcon,
        draggable: true,
        zIndexOffset: 1000,
      }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onPickLocation(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
      pickMarkerRef.current = marker;
    }

    const handleClick = (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      pickMarkerRef.current?.setLatLng([lat, lng]);
      onPickLocation(lat, lng);
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickLocation, onPickLocation, layerMode]);

  if (layerMode === 'google-embed') {
    const focusLat = pickLocation?.lat ?? selectedHouse?.lat ?? CSU_CAMPUS.lat;
    const focusLng = pickLocation?.lng ?? selectedHouse?.lng ?? CSU_CAMPUS.lng;
    const label = pickLocation
      ? 'Selected Boarding House Pin'
      : selectedHouse?.name || CSU_CAMPUS.name;
    const embedSrc = `https://maps.google.com/maps?q=${focusLat},${focusLng}%20(${encodeURIComponent(
      label
    )})&t=m&z=17&output=embed`;

    return (
      <div className={`relative h-full w-full overflow-hidden bg-[#EAF6EE] ${className}`}>
        <iframe
          title="Google Maps — Caraga State University Ampayon"
          src={embedSrc}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#EAF6EE] ${
        perspective3D ? 'map-3d-stage' : ''
      } ${className}`}
    >
      <div
        ref={containerRef}
        className={`h-full w-full ${perspective3D ? 'map-3d-plane' : 'map-flat-plane'}`}
      />
      {perspective3D && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#FDFBF3] via-[#FDFBF3]/70 to-transparent"
        />
      )}
    </div>
  );
}
