import React, { useEffect, useRef, useState } from 'react';
import { Compass, Layers, Loader2, Mountain, Sparkles } from 'lucide-react';
import { JyotirlingaShrine, RASHI_NAMES } from '../data/jyotirlingas';
import { ICard } from '../types';

interface DhamDishaSatelliteMapProps {
  userCoords: { latitude: number; longitude: number } | null;
  selectedShrine: JyotirlingaShrine;
  deviceHeading: number | null;
  isExactAligned: boolean;
  viewMode: 'dham' | 'sky';
  onViewModeChange: (mode: 'dham' | 'sky') => void;
  cards: ICard[];
  onCardClick?: (card: ICard) => void;
}

const MAPLIBRE_CSS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.0/dist/maplibre-gl.css';
const MAPLIBRE_JS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.0/dist/maplibre-gl.js';

let mapLibreLoadPromise: Promise<any> | null = null;

function loadMapLibre(): Promise<any> {
  const win = window as any;
  if (win.maplibregl) return Promise.resolve(win.maplibregl);
  if (mapLibreLoadPromise) return mapLibreLoadPromise;

  mapLibreLoadPromise = new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${MAPLIBRE_CSS}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = MAPLIBRE_CSS;
      document.head.appendChild(link);
    }

    const existingScript = document.querySelector(`script[src="${MAPLIBRE_JS}"]`);
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(win.maplibregl));
      existingScript.addEventListener('error', () => reject(new Error('Failed to load MapLibre GL')));
      return;
    }

    const script = document.createElement('script');
    script.src = MAPLIBRE_JS;
    script.async = true;
    script.onload = () => resolve(win.maplibregl);
    script.onerror = () => {
      mapLibreLoadPromise = null;
      reject(new Error('Failed to load MapLibre GL'));
    };
    document.head.appendChild(script);
  });

  return mapLibreLoadPromise;
}

function destinationPoint(lat: number, lon: number, bearingDeg: number, distanceKm: number): [number, number] {
  const R = 6371;
  const brng = (bearingDeg * Math.PI) / 180;
  const d = distanceKm / R;
  const lat1 = (lat * Math.PI) / 180;
  const lon1 = (lon * Math.PI) / 180;

  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(brng));
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );

  return [(lon2 * 180) / Math.PI, (lat2 * 180) / Math.PI];
}

function extractCardDegree(card: ICard): number | null {
  const pos: any = card.astronomicalPlacement;
  if (!pos) return null;
  if (typeof pos.longitude === 'number' && Number.isFinite(pos.longitude)) {
    return ((pos.longitude % 360) + 360) % 360;
  }
  const rashiList = [
    'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
    'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
  ];
  const signIdx = typeof pos.sign === 'string' ? rashiList.indexOf(pos.sign.toLowerCase()) : -1;
  const deg = typeof pos.degree === 'number' ? pos.degree : typeof pos.degreeInSign === 'number' ? pos.degreeInSign : NaN;
  if (signIdx >= 0 && Number.isFinite(deg)) {
    return (signIdx * 30 + deg) % 360;
  }
  return null;
}

export const DhamDishaSatelliteMap: React.FC<DhamDishaSatelliteMapProps> = ({
  userCoords,
  selectedShrine,
  deviceHeading,
  isExactAligned,
  viewMode,
  onViewModeChange,
  cards,
  onCardClick,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const mapLibRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [terrainEnabled, setTerrainEnabled] = useState(false);

  const centerLat = userCoords?.latitude ?? selectedShrine.latitude;
  const centerLon = userCoords?.longitude ?? selectedShrine.longitude;

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const maplibregl = await loadMapLibre();
        if (cancelled || !containerRef.current) return;
        mapLibRef.current = maplibregl;

        if (mapRef.current) {
          mapRef.current.remove();
        }

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: {
            version: 8,
            sources: {
              'eox-satellite': {
                type: 'raster',
                tiles: [
                  'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
                ],
                tileSize: 256,
                attribution: '© EOX IT Services GmbH / Sentinel-2 cloudless',
              },
              terrain: {
                type: 'raster-dem',
                tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
                tileSize: 256,
                encoding: 'terrarium',
                maxzoom: 14,
              },
            },
            layers: [
              {
                id: 'eox-satellite-layer',
                type: 'raster',
                source: 'eox-satellite',
                minzoom: 0,
                maxzoom: 18,
              },
            ],
          },
          center: [centerLon, centerLat],
          zoom: viewMode === 'sky' ? 4.4 : 4.2,
          pitch: 32,
          bearing: deviceHeading ?? 0,
          attributionControl: true,
        });

        map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

        map.on('load', () => {
          if (cancelled) return;
          map.addSource('dham-ray', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addLayer({
            id: 'dham-ray-glow',
            type: 'line',
            source: 'dham-ray',
            paint: {
              'line-color': '#F6D365',
              'line-width': 6,
              'line-opacity': 0.35,
            },
          });
          map.addLayer({
            id: 'dham-ray-line',
            type: 'line',
            source: 'dham-ray',
            paint: {
              'line-color': '#FFF3C4',
              'line-width': 2.2,
              'line-dasharray': [2, 2],
            },
          });

          map.addSource('rashi-sectors', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addLayer({
            id: 'rashi-sectors-line',
            type: 'line',
            source: 'rashi-sectors',
            paint: {
              'line-color': '#E8C57B',
              'line-width': 1.2,
              'line-opacity': 0.65,
            },
          });

          setLoading(false);
        });

        mapRef.current = map;
      } catch (err: any) {
        if (!cancelled) {
          setLoadError(err?.message || 'Unable to load satellite globe.');
          setLoading(false);
        }
      }
    };

    void init();

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Toggle 3D terrain
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    if (terrainEnabled) {
      map.setTerrain({ source: 'terrain', exaggeration: 1.5 });
      map.easeTo({ pitch: 58, duration: 700 });
    } else {
      map.setTerrain(null);
      map.easeTo({ pitch: 32, duration: 700 });
    }
  }, [terrainEnabled]);

  // Smoothly update bearing ray, 12-rashi sky sectors, and card/dham markers
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = mapLibRef.current;
    if (!map || !maplibregl || loading) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const raySource = map.getSource('dham-ray');
    const rashiSource = map.getSource('rashi-sectors');

    if (raySource) {
      if (userCoords) {
        raySource.setData({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: [
                  [userCoords.longitude, userCoords.latitude],
                  [selectedShrine.longitude, selectedShrine.latitude],
                ],
              },
              properties: {},
            },
          ],
        });
      } else {
        raySource.setData({ type: 'FeatureCollection', features: [] });
      }
    }

    if (rashiSource) {
      const features: any[] = [];
      if (viewMode === 'sky') {
        const radiusKm = 900;
        for (let i = 0; i < 12; i++) {
          const deg = i * 30;
          const end = destinationPoint(centerLat, centerLon, deg, radiusKm);
          features.push({
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [[centerLon, centerLat], end],
            },
            properties: { rashi: RASHI_NAMES[i] },
          });

          const labelPos = destinationPoint(centerLat, centerLon, deg + 15, radiusKm * 0.82);
          const lbl = document.createElement('div');
          lbl.className =
            'rounded-full bg-[#2B170A]/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5DEAA] backdrop-blur-sm border border-[#D4AF37]/45 pointer-events-none';
          lbl.textContent = RASHI_NAMES[i];
          markersRef.current.push(new maplibregl.Marker({ element: lbl }).setLngLat(labelPos).addTo(map));
        }
      }
      rashiSource.setData({ type: 'FeatureCollection', features });
    }

    // User location pin
    if (userCoords) {
      const userEl = document.createElement('div');
      userEl.className =
        'h-4 w-4 rounded-full border-2 border-white bg-[#2563EB] shadow-[0_0_0_6px_rgba(37,99,235,0.28)]';
      markersRef.current.push(
        new maplibregl.Marker({ element: userEl })
          .setLngLat([userCoords.longitude, userCoords.latitude])
          .addTo(map),
      );
    }

    // Selected Dham marker
    const dhamEl = document.createElement('div');
    dhamEl.className = `flex flex-col items-center pointer-events-none`;
    dhamEl.innerHTML = `<div class="rounded-full border-2 ${
      isExactAligned ? 'border-emerald-300 bg-emerald-700 scale-110' : 'border-[#F5DEAA] bg-[#6B1A0D]'
    } px-2.5 py-0.5 text-[10px] font-bold text-white shadow-lg whitespace-nowrap transition">${selectedShrine.name}</div><div class="mt-0.5 h-3 w-3 rounded-full border-2 border-white ${
      isExactAligned ? 'bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.95)]' : 'bg-[#D4AF37] shadow-[0_0_10px_rgba(212,175,55,0.8)]'
    }"></div>`;
    markersRef.current.push(
      new maplibregl.Marker({ element: dhamEl })
        .setLngLat([selectedShrine.longitude, selectedShrine.latitude])
        .addTo(map),
    );

    // Real PyJHora Parrot Cards plotted on the Sky View globe at natal degrees
    if (viewMode === 'sky' && cards.length > 0) {
      const radiusKm = 560;
      const plotted = cards.slice(0, 55);
      plotted.forEach((card, idx) => {
        const deg = extractCardDegree(card);
        if (deg === null) return;
        const pos = destinationPoint(centerLat, centerLon, deg, radiusKm + (idx % 3) * 65);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'rounded-full border border-[#F5DEAA]/80 bg-[#FFFDF8]/95 px-2 py-0.5 text-[9px] font-bold text-[#3A2416] shadow-md transition hover:scale-110 hover:bg-[#7E2110] hover:text-white';
        btn.textContent = card.title?.slice(0, 14) || card.label || card.cardId || 'Card';
        btn.title = `${card.title || card.label || 'Parrot Card'} (${deg.toFixed(1)}°)`;
        btn.addEventListener('click', () => onCardClick?.(card));
        markersRef.current.push(new maplibregl.Marker({ element: btn }).setLngLat(pos).addTo(map));
      });
    }

    if (viewMode === 'dham' && userCoords) {
      const bounds = new maplibregl.LngLatBounds()
        .extend([userCoords.longitude, userCoords.latitude])
        .extend([selectedShrine.longitude, selectedShrine.latitude]);
      map.fitBounds(bounds, { padding: 64, maxZoom: 6.2, duration: 900 });
    } else if (viewMode === 'sky') {
      map.easeTo({ center: [centerLon, centerLat], zoom: 4.1, duration: 900 });
    } else {
      map.easeTo({
        center: [selectedShrine.longitude, selectedShrine.latitude],
        zoom: 5.5,
        duration: 900,
      });
    }
  }, [userCoords, selectedShrine, isExactAligned, viewMode, cards, loading, centerLat, centerLon, onCardClick]);

  // Follow live phone compass heading when available
  useEffect(() => {
    const map = mapRef.current;
    if (!map || loading || deviceHeading === null) return;
    map.setBearing(deviceHeading);
  }, [deviceHeading, loading]);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#8C6D3B]/35 bg-[#1D1510] shadow-xl">
      {/* Top Overlay Controls */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto inline-flex rounded-full border border-[#F5DEAA]/45 bg-[#24150B]/80 p-0.5 text-[11px] font-semibold text-[#F5DEAA] shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => onViewModeChange('dham')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
              viewMode === 'dham' ? 'bg-[#8C6D3B] text-white' : 'hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Dhām View</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('sky')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
              viewMode === 'sky' ? 'bg-[#8C6D3B] text-white' : 'hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Sky View (12 Rashi)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setTerrainEnabled((prev) => !prev)}
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold shadow-lg backdrop-blur-md transition ${
            terrainEnabled
              ? 'border-emerald-300/70 bg-emerald-800/85 text-white'
              : 'border-[#F5DEAA]/45 bg-[#24150B]/80 text-[#F5DEAA] hover:bg-[#3A2212]/90'
          }`}
        >
          <Mountain className="h-3.5 w-3.5" />
          <span>{terrainEnabled ? '3D Terrain On' : '3D Terrain'}</span>
        </button>
      </div>

      {/* Alignment glow banner */}
      {isExactAligned && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-full border border-emerald-300/80 bg-emerald-900/90 px-4 py-1.5 text-xs font-bold text-emerald-100 shadow-lg backdrop-blur-md">
          Aligned with {selectedShrine.name}
        </div>
      )}

      {/* Map Container */}
      <div ref={containerRef} className="h-[420px] w-full sm:h-[480px]" />

      {/* Loading / Error State */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#1D1510]/85 text-[#F5DEAA]">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span className="text-xs font-medium">Loading Dhām Disha Satellite Globe…</span>
        </div>
      )}
      {loadError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#1D1510]/95 p-6 text-center text-[#F5DEAA]">
          <Layers className="h-6 w-6 text-amber-400" />
          <span className="text-xs">{loadError}</span>
        </div>
      )}
    </div>
  );
};
