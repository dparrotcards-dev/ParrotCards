import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { dhamDishaService } from '../services/dhamDishaService';
import './DhamDishaPage.css';

interface DhamEntity {
  name: string;
  en?: string;
  cat: string;
  lon: number;
  r: number;
  deg: string;
  d9: string;
  nak: string;
  pada: number;
  lord: string;
  house: number;
  karaka?: string;
}

interface DhamProfile {
  name: string;
  date: string;
  time: string;
  place: string;
  latitude?: number;
  longitude?: number;
  timezone?: number;
}

interface BuiltHoroscope {
  who: DhamProfile;
  ents: DhamEntity[];
  info: [string, string][];
}

const EOX = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/';
const MAPLIBRE_CSS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.0/dist/maplibre-gl.css';
const MAPLIBRE_JS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.0/dist/maplibre-gl.js';
const RAD = Math.PI / 180;

const SHRINES: [string, number, number][] = [
  ['सोमनाथ', 70.401, 20.888],
  ['मल्लिकार्जुन', 78.868, 16.074],
  ['महाकालेश्वर', 75.768, 23.183],
  ['ओंकारेश्वर', 76.151, 22.246],
  ['वैद्यनाथ', 86.7, 24.493],
  ['भीमाशंकर', 73.536, 19.072],
  ['रामेश्वरम्', 79.317, 9.288],
  ['नागेश्वर', 69.087, 22.336],
  ['काशी विश्वनाथ', 83.011, 25.311],
  ['त्र्यम्बकेश्वर', 73.531, 19.932],
  ['केदारनाथ', 79.067, 30.735],
  ['घृष्णेश्वर', 75.17, 20.025],
  ['एकलिंगजी, कैलाशपुरी', 73.722, 24.746],
  ['सूरजकुण्ड, मझेरा', 73.633156, 25.191601],
  ['श्रीनाथजी, नाथद्वारा', 73.817, 24.929],
  ['जगन्नाथ पुरी', 85.818, 19.805],
  ['श्री राम मंदिर, अयोध्या', 82.194, 26.795],
  ['अमरनाथ', 75.501, 34.215],
];

const RA = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुम्भ', 'मीन'];
const SG = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const LORD = ['मंगल', 'शुक्र', 'बुध', 'चन्द्र', 'सूर्य', 'बुध', 'शुक्र', 'मंगल', 'गुरु', 'शनि', 'शनि', 'गुरु'];
const NK = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
  'मघा', 'पूर्वाफाल्गुनी', 'उत्तराफाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
  'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वाभाद्रपद', 'उत्तराभाद्रपद', 'रेवती',
];
const HI: Record<string, string> = {
  Lagna: 'लग्न', Ascendant: 'लग्न', Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल',
  Mercury: 'बुध', Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु',
};
const KN = ['आत्मकारक', 'अमात्यकारक', 'भ्रातृकारक', 'मातृकारक', 'पुत्रकारक', 'ज्ञातिकारक', 'दाराकारक'];

function eoxThumb(lon: number, lat: number): string {
  const n = 8192;
  const f = lat * RAD;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan(f) + 1 / Math.cos(f)) / Math.PI) / 2) * n);
  return `${EOX}13/${y}/${x}.jpg`;
}

function signIndexOf(v: any): number {
  if (typeof v === 'number' && v >= 0 && v < 12) return Math.floor(v);
  if (typeof v === 'string') {
    const idx = SG.findIndex((s) => v.toLowerCase().startsWith(s.toLowerCase()));
    if (idx >= 0) return idx;
  }
  return -1;
}

function extractLon(node: any): number | null {
  if (typeof node === 'number' && Number.isFinite(node) && node >= 0 && node < 360) return node;
  if (Array.isArray(node) && node.length >= 2) {
    const s = signIndexOf(node[0]);
    const d = Number(node[1]);
    if (s >= 0 && Number.isFinite(d) && d >= 0 && d < 30) return s * 30 + d;
  }
  if (!node || typeof node !== 'object') return null;
  if (typeof node.longitude === 'number' && Number.isFinite(node.longitude)) return ((node.longitude % 360) + 360) % 360;
  const d =
    typeof node.deg === 'number'
      ? node.deg
      : typeof node.degree === 'number'
        ? node.degree
        : typeof node.degrees === 'number'
          ? node.degrees
          : typeof node.deg === 'string'
            ? parseFloat(node.deg)
            : NaN;
  const s = signIndexOf(node.sign ?? node.signName ?? node.rasi ?? node.raasi ?? node.rashi);
  if (Number.isFinite(d)) {
    if (d >= 30) return ((d % 360) + 360) % 360;
    if (s >= 0) return s * 30 + d;
  }
  return null;
}

function buildFromPyJHora(rawHoroscope: any, parsedPoints: any, who: DhamProfile): BuiltHoroscope {
  const mapPoints = new Map<string, number>();

  // 1) Prefer Backend's already-normalized PyJHora parsedPoints
  if (parsedPoints && typeof parsedPoints === 'object') {
    for (const [k, v] of Object.entries<any>(parsedPoints)) {
      const lon = extractLon(v);
      if (lon !== null) {
        const canonical = k === 'Ascendant' ? 'Lagna' : k;
        mapPoints.set(canonical, lon);
      }
    }
  }

  // 2) Fallback: scan rawHoroscope D-1_rasi
  const h = rawHoroscope?.horoscope || rawHoroscope || {};
  const d1 = h?.divisional_charts?.['D-1_rasi'] || h?.rasi_chart || h?.d1 || {};
  if (d1 && typeof d1 === 'object') {
    for (const [k, v] of Object.entries(d1)) {
      const lon = extractLon(v);
      const canonical = k === 'Ascendant' ? 'Lagna' : k;
      if (lon !== null && !mapPoints.has(canonical)) {
        mapPoints.set(canonical, lon);
      }
    }
  }

  const coreOrder = ['Lagna', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const list: { name: string; en: string; cat: string; lon: number; karaka?: string }[] = [];

  for (const key of coreOrder) {
    const lon = mapPoints.get(key);
    if (lon !== undefined) {
      list.push({ name: HI[key] || key, en: key, cat: 'ग्रह', lon });
    }
  }

  if (list.length === 0) {
    throw new Error('PyJHora ग्रह डेटा उपलब्ध नहीं है।');
  }

  const ascLon = mapPoints.get('Lagna') ?? list[0].lon;
  const ascSign = Math.floor(ascLon / 30);

  const seven = list
    .filter((e) => ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].includes(e.en))
    .sort((a, b) => (b.lon % 30) - (a.lon % 30));
  seven.forEach((e, i) => {
    e.karaka = KN[i];
  });

  const ents: DhamEntity[] = list.map((e) => {
    const r = Math.floor(e.lon / 30) % 12;
    const n = Math.floor((e.lon * 27) / 360) % 27;
    return {
      ...e,
      r,
      deg: (e.lon % 30).toFixed(2),
      d9: RA[Math.floor((e.lon * 9) / 30) % 12],
      nak: NK[n],
      pada: (Math.floor((e.lon * 108) / 360) % 4) + 1,
      lord: LORD[r],
      house: ((r - ascSign + 12) % 12) + 1,
    };
  });

  const info: [string, string][] = [
    ['नाम', who.name],
    ['जन्म', `${who.date} ${who.time}`],
    ['स्थान', who.place],
    ['गणना', 'PyJHora (Drik Siddhant · Pushya Paksha)'],
  ];

  return { who, ents, info };
}

let mapLibrePromise: Promise<any> | null = null;

function loadMapLibre(): Promise<any> {
  const win = window as any;
  if (win.maplibregl) return Promise.resolve(win.maplibregl);
  if (mapLibrePromise) return mapLibrePromise;

  mapLibrePromise = new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${MAPLIBRE_CSS}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = MAPLIBRE_CSS;
      document.head.appendChild(link);
    }
    const existing = document.querySelector(`script[src="${MAPLIBRE_JS}"]`);
    if (existing) {
      if (win.maplibregl) {
        resolve(win.maplibregl);
        return;
      }
      existing.addEventListener('load', () => resolve(win.maplibregl));
      existing.addEventListener('error', () => {
        mapLibrePromise = null;
        reject(new Error('MapLibre load failed'));
      });
      return;
    }
    const script = document.createElement('script');
    script.src = MAPLIBRE_JS;
    script.async = true;
    script.onload = () => resolve(win.maplibregl);
    script.onerror = () => {
      mapLibrePromise = null;
      reject(new Error('MapLibre load failed'));
    };
    document.head.appendChild(script);
  });

  return mapLibrePromise;
}

function bearingDeg(a: [number, number], b: [number, number]): number {
  const d = (b[0] - a[0]) * RAD;
  const p = a[1] * RAD;
  const q = b[1] * RAD;
  return (((Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) / RAD) + 360) % 360);
}

function destPoint(me: [number, number], br: number, dRad: number): [number, number] {
  const A = br * RAD;
  const f = me[1] * RAD;
  const g = Math.asin(Math.sin(f) * Math.cos(dRad) + Math.cos(f) * Math.sin(dRad) * Math.cos(A));
  return [me[0] + Math.atan2(Math.sin(A) * Math.sin(dRad) * Math.cos(f), Math.cos(dRad) - Math.sin(f) * Math.sin(g)) / RAD, g / RAD];
}

const QUESTIONS: [keyof DhamProfile, string, string, string][] = [
  ['name', 'text', 'आपका नाम?', 'इस नाम से आपका आकाश खुलेगा।'],
  ['date', 'date', 'जन्म की तारीख़?', 'उस दिन के ग्रह, तिथि और कारक यहाँ से जुड़ेंगे।'],
  ['time', 'time', 'जन्म का समय?', 'समय से आपका लग्न और बारह भाव तय होते हैं।'],
  ['place', 'text', 'जन्म स्थान?', 'स्थान से जानेंगे कि कौन सा धाम आपके किस कारक से जुड़ता है।'],
];

const Starfield: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const stars = Array.from({ length: 160 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.4 + Math.random() * 1.2,
      p: Math.random() * Math.PI * 2,
      s: 0.6 + Math.random() * 1.8,
      c: Math.random() < 0.14 ? '#9beaff' : Math.random() < 0.1 ? '#c9b5ff' : '#ffffff',
    }));

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (t: number) => {
      const sec = t * 0.001;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const st of stars) {
        const w = (Math.sin(sec * st.s + st.p) + 1) * 0.5;
        ctx.globalAlpha = 0.25 + w * 0.72;
        ctx.fillStyle = st.c;
        ctx.beginPath();
        ctx.arc(st.x * canvas.width, st.y * canvas.height, st.r * (0.8 + w * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="dd-starfield" aria-hidden="true" />;
};

export const DhamDishaPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<'form' | 'pick' | 'globe'>('form');
  const [qi, setQi] = useState(0);
  const [profile, setProfile] = useState<DhamProfile>({ name: '', date: '', time: '', place: '' });
  const [formMsg, setFormMsg] = useState('');
  const [calculating, setCalculating] = useState(false);
  const [horoscope, setHoroscope] = useState<BuiltHoroscope | null>(null);
  const [selectedShrine, setSelectedShrine] = useState<number | null>(null);
  const [skyMode, setSkyMode] = useState(false);
  const [terrainOn, setTerrainOn] = useState(false);
  const [heading, setHeading] = useState(0);
  const [meCoords, setMeCoords] = useState<[number, number]>([73.88, 25.07]);
  const [placeLabel, setPlaceLabel] = useState('आपका स्थान');
  const [aligned, setAligned] = useState(false);
  const [audioPaused, setAudioPaused] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioTitle, setAudioTitle] = useState('Ram Raksha Resonance');
  const [zoomHtml, setZoomHtml] = useState<React.ReactNode | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const ramAudioRef = useRef<HTMLAudioElement | null>(null);

  // Pre-fill saved permanent Birth Profile automatically on mount
  useEffect(() => {
    const applySavedProfile = (p: any) => {
      if (!p || typeof p !== 'object') return;
      setProfile((prev) => ({
        name: p.name || prev.name,
        date: p.dateOfBirth ? String(p.dateOfBirth).slice(0, 10) : prev.date,
        time: p.timeOfBirth ? String(p.timeOfBirth).slice(0, 5) : prev.time,
        place: p.place || prev.place,
        latitude: typeof p.latitude === 'number' ? p.latitude : prev.latitude,
        longitude: typeof p.longitude === 'number' ? p.longitude : prev.longitude,
        timezone: typeof p.timezone === 'number' ? p.timezone : prev.timezone ?? 5.5,
      }));
    };

    try {
      const cached = JSON.parse(localStorage.getItem('pc_profile') || 'null');
      if (cached) applySavedProfile(cached);
    } catch {
      // ignore
    }

    api
      .get('/profiles/my')
      .then((res) => {
        const prof = res.data?.data?.profile || res.data?.data;
        if (prof) applySavedProfile(prof);
      })
      .catch(() => {
        // non-blocking
      });
  }, []);

  const handleNext = async () => {
    const [key] = QUESTIONS[qi];
    if (!String(profile[key] || '').trim()) return;
    if (qi < 3) {
      setQi(qi + 1);
      setFormMsg('');
      return;
    }

    setCalculating(true);
    setFormMsg('PyJHora से आपका आकाश गणना हो रहा है…');
    try {
      // 1) Try saved permanent PyJHora horoscope first
      let built: BuiltHoroscope | null = null;
      try {
        const myRes = await api.get('/dham-disha/my-horoscope');
        if (myRes.data?.success && myRes.data?.data) {
          built = buildFromPyJHora(
            myRes.data.data.rawHoroscope,
            myRes.data.data.parsedPoints,
            profile,
          );
        }
      } catch {
        // Fall through to live calculate
      }

      // 2) Live PyJHora calculation using profile coordinates
      if (!built) {
        const calcRes = await api.post('/dham-disha/calculate', {
          name: profile.name,
          date: profile.date,
          time: profile.time.length === 5 ? `${profile.time}:00` : profile.time,
          place: profile.place,
          latitude: profile.latitude ?? 24.5854,
          longitude: profile.longitude ?? 73.7125,
          timezone: profile.timezone ?? 5.5,
        });
        built = buildFromPyJHora(
          calcRes.data?.data?.rawHoroscope,
          calcRes.data?.data?.parsedPoints,
          profile,
        );
      }

      setHoroscope(built);
      setFormMsg('');
      setStep('pick');
    } catch (err: any) {
      setFormMsg(`PyJHora डेटा लोड नहीं हुआ: ${err?.message || 'Unknown error'}`);
    } finally {
      setCalculating(false);
    }
  };

  const shrineGroups = useMemo(() => {
    if (!horoscope) return [];
    const mine: Record<number, DhamEntity[]> = {};
    horoscope.ents
      .filter((e) => e.karaka)
      .sort((a, b) => KN.indexOf(a.karaka!) - KN.indexOf(b.karaka!))
      .forEach((e) => {
        if (!mine[e.r]) mine[e.r] = [];
        mine[e.r].push(e);
      });

    const karakaIds = Object.keys(mine)
      .map(Number)
      .sort((a, b) => KN.indexOf(mine[a][0].karaka!) - KN.indexOf(mine[b][0].karaka!));
    const otherJyotirlingas = Array.from({ length: 12 }, (_, i) => i).filter((i) => !mine[i]);
    const otherTirths = [12, 13, 14, 15, 16, 17];

    return [
      { title: 'आपके कारक ज्योतिर्लिंग', ids: karakaIds, mine },
      { title: 'अन्य ज्योतिर्लिंग', ids: otherJyotirlingas, mine },
      { title: 'मेवाड़ एवं अन्य तीर्थ', ids: otherTirths, mine },
    ];
  }, [horoscope]);

  // Initialize MapLibre 3D globe when entering globe view
  useEffect(() => {
    if (step !== 'globe' || selectedShrine === null || !mapContainerRef.current) return;
    let cancelled = false;

    const init = async () => {
      const maplibregl = await loadMapLibre();
      if (cancelled || !mapContainerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const target: [number, number] = [SHRINES[selectedShrine][1], SHRINES[selectedShrine][2]];
      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        center: meCoords,
        zoom: skyMode ? 1.4 : 4.2,
        pitch: skyMode ? 0 : terrainOn ? 58 : 35,
        bearing: skyMode ? 0 : heading,
        attributionControl: { compact: true },
        style: {
          version: 8,
          projection: { type: 'globe' },
          sources: {
            sat: {
              type: 'raster',
              tiles: [`${EOX}{z}/{y}/{x}.jpg`],
              tileSize: 256,
              maxzoom: 14,
              attribution: '© EOX IT Services GmbH / Sentinel-2 cloudless',
            },
            dem: {
              type: 'raster-dem',
              tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
              encoding: 'terrarium',
              tileSize: 256,
              maxzoom: 13,
            },
            rashi: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
            cards: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
            ray: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
          },
          layers: [
            { id: 'sat', type: 'raster', source: 'sat' },
            { id: 'rashi', type: 'line', source: 'rashi', paint: { 'line-color': '#ffe2a8', 'line-width': 1.2, 'line-opacity': 0.55 } },
            { id: 'ray-glow', type: 'line', source: 'ray', paint: { 'line-color': '#ff9f1c', 'line-width': 10, 'line-blur': 8, 'line-opacity': 0.7 } },
            { id: 'ray-core', type: 'line', source: 'ray', paint: { 'line-color': '#fff3c4', 'line-width': 2.2 } },
          ],
        },
      });

      map.on('load', () => {
        if (cancelled) return;
        map.resize();
        const features: any[] = [];
        const ringRad = skyMode ? Math.PI * 0.995 : 300 / 6371;
        for (let i = 0; i < 12; i++) {
          const coords: [number, number][] = [];
          for (let k = 0; k <= 24; k++) coords.push(destPoint(meCoords, -i * 30, (ringRad * k) / 24));
          features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: {} });

          const lblEl = document.createElement('div');
          lblEl.className = `dd-rl ${i === selectedShrine ? 'on' : ''}`;
          lblEl.textContent = RA[i];
          markersRef.current.push(
            new maplibregl.Marker({ element: lblEl })
              .setLngLat(destPoint(meCoords, -i * 30 - 15, skyMode ? 0.65 : ringRad * 0.88))
              .addTo(map),
          );
        }
        map.getSource('rashi').setData({ type: 'FeatureCollection', features });
        map.getSource('ray').setData({
          type: 'FeatureCollection',
          features: [
            { type: 'Feature', geometry: { type: 'LineString', coordinates: [meCoords, target] }, properties: {} },
          ],
        });

        // Register glowing suit-card icons (♠ ♦ ♥ ♣) directly on the globe
        ['♠', '♦', '♥', '♣'].forEach((glyph, i) => {
          ([
            ['o', '#ffb347'],
            ['w', '#d6ecff'],
          ] as const).forEach(([prefix, color]) => {
            const imgId = `${prefix}${i}`;
            if (map.hasImage(imgId)) return;
            const c = document.createElement('canvas');
            c.width = 40;
            c.height = 40;
            const x = c.getContext('2d');
            if (!x) return;
            x.font = '30px serif';
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            x.shadowColor = color;
            x.shadowBlur = 7;
            x.fillStyle = color;
            x.fillText(glyph, 20, 21);
            map.addImage(imgId, x.getImageData(0, 0, 40, 40), { pixelRatio: 2 });
          });
        });

        const entsList = horoscope?.ents || [];
        const cardFeatures = entsList.map((ent, idx) => {
          const own = ent.r === selectedShrine;
          const u = (idx * 0.618) % 1;
          const distRad = skyMode ? 0.16 + u * 2.2 : ringRad * (0.35 + 0.48 * u);
          return {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: destPoint(meCoords, -ent.lon, distRad),
            },
            properties: {
              idx,
              ph: idx % 2,
              s: `${own ? 'o' : 'w'}${idx % 4}`,
              r: own ? 1.15 : 0.8,
            },
          };
        });
        map.getSource('cards').setData({ type: 'FeatureCollection', features: cardFeatures });

        for (const n of [0, 1]) {
          map.addLayer({
            id: `dd-c${n}`,
            type: 'symbol',
            source: 'cards',
            filter: ['==', ['get', 'ph'], n],
            layout: {
              'icon-image': ['get', 's'],
              'icon-size': ['get', 'r'],
              'icon-allow-overlap': true,
            },
          });
        }

        // Open card details modal when tapping a suit icon on the globe
        map.on('click', (e: any) => {
          const hit = map.queryRenderedFeatures(
            [
              [e.point.x - 14, e.point.y - 14],
              [e.point.x + 14, e.point.y + 14],
            ],
            { layers: ['dd-c0', 'dd-c1'] },
          )[0];
          if (!hit) return;
          const ent = entsList[Number(hit.properties?.idx)];
          if (!ent) return;
          setZoomHtml(
            <>
              <b>{ent.name}</b>
              <br />
              <small>{ent.karaka || ent.cat}</small>
              <br />
              {RA[ent.r]} {ent.deg}°<br />
              भाव {ent.house} · D9 {ent.d9}
              <br />
              {ent.nak} {ent.pada} · स्वामी {ent.lord}
              <br />
              <small>{SHRINES[ent.r]?.[0] || ''}</small>
            </>,
          );
        });

        // Subtle twinkling pulse on the globe suit cards
        const pulseTimer = window.setInterval(() => {
          const m = mapRef.current;
          if (!m || !m.isStyleLoaded()) return;
          const nowSec = performance.now() / 1000;
          for (const n of [0, 1]) {
            if (m.getLayer(`dd-c${n}`)) {
              m.setPaintProperty(`dd-c${n}`, 'icon-opacity', 0.58 + 0.42 * Math.sin(nowSec * 2.4 + n * Math.PI));
            }
          }
        }, 80);
        map.once('remove', () => window.clearInterval(pulseTimer));

        const meEl = document.createElement('div');
        meEl.className = 'dd-map-pin-me';
        meEl.innerHTML = `<i></i><b>✦ ${horoscope?.who.name || 'You'} · ${placeLabel}</b>`;
        markersRef.current.push(new maplibregl.Marker({ element: meEl }).setLngLat(meCoords).addTo(map));

        const dhamEl = document.createElement('div');
        dhamEl.className = 'dd-map-dham';
        dhamEl.innerHTML = `<img src="${eoxThumb(target[0], target[1])}" alt="" /><b>${SHRINES[selectedShrine][0]}</b>`;
        markersRef.current.push(new maplibregl.Marker({ element: dhamEl }).setLngLat(target).addTo(map));
      });

      mapRef.current = map;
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
  }, [step, selectedShrine, skyMode, meCoords, placeLabel, horoscope?.who.name, horoscope?.ents]);

  // Preload Ram Raksha Resonance audio from published Daily Resonance recordings
  useEffect(() => {
    let active = true;
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.85;
    audio.addEventListener('play', () => setAudioPlaying(true));
    audio.addEventListener('pause', () => setAudioPlaying(false));
    ramAudioRef.current = audio;

    api
      .get('/daily-resonance/recordings')
      .then((res) => {
        if (!active) return;
        const list: any[] = res.data?.data?.recordings || res.data?.data || [];
        if (!Array.isArray(list) || list.length === 0) return;
        const ramMatch = list.find((item) => /ram\s*raksha|राम\s*रक्षा/i.test(String(item?.title || '')));
        const chosen = ramMatch || list[0];
        if (chosen?.title) setAudioTitle(String(chosen.title));
        const rawUrl: string = chosen?.audioUrl || (chosen?._id ? `/daily-resonance/recordings/${chosen._id}/audio` : '');
        if (!rawUrl) return;
        const resolvedUrl = rawUrl.startsWith('http')
          ? rawUrl
          : `${api.defaults.baseURL?.replace(/\/$/, '') || '/api/v1'}${rawUrl.startsWith('/') ? rawUrl.replace(/^\/api\/v1/, '') : `/${rawUrl}`}`;
        const withFull = resolvedUrl.includes('full=1')
          ? resolvedUrl
          : `${resolvedUrl}${resolvedUrl.includes('?') ? '&' : '?'}full=1`;
        audio.src = withFull;
        audio.load();
      })
      .catch(() => {
        // Fallback: no-op if network unavailable
      });

    return () => {
      active = false;
      audio.pause();
      audio.src = '';
      ramAudioRef.current = null;
    };
  }, []);

  const primeRamAudio = React.useCallback(() => {
    const audio = ramAudioRef.current;
    if (!audio || !audio.src) return;
    audio.muted = true;
    audio
      .play()
      .then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
      })
      .catch(() => {
        audio.muted = false;
      });
  }, []);

  // Auto-play Ram Raksha Resonance audio when aligned with the Dham; pause when leaving alignment/globe
  useEffect(() => {
    const audio = ramAudioRef.current;
    if (!audio) return;
    if (step === 'globe' && !skyMode && aligned && !audioPaused) {
      if (audio.src) {
        void audio.play().catch(() => {});
      }
    } else {
      audio.pause();
    }
  }, [step, skyMode, aligned, audioPaused]);

  // Update bearing + alignment detection
  useEffect(() => {
    if (step !== 'globe' || selectedShrine === null) return;
    const map = mapRef.current;
    if (map && !skyMode) map.setBearing(heading);
    const target: [number, number] = [SHRINES[selectedShrine][1], SHRINES[selectedShrine][2]];
    const br = bearingDeg(meCoords, target);
    const off = ((br - heading + 540) % 360) - 180;
    const nowAligned = Math.abs(off) < 7;
    if (nowAligned && !aligned) {
      setAudioPaused(false);
      navigator.vibrate?.(150);
      void dhamDishaService
        .recordAlignment({
          entityId: SHRINES[selectedShrine][0],
          entityType: 'dham',
          bearingDegrees: br,
          latitude: meCoords[1],
          longitude: meCoords[0],
        })
        .catch(() => {});
    }
    setAligned(nowAligned);
  }, [heading, step, selectedShrine, skyMode, meCoords, aligned]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    map.setTerrain(terrainOn ? { source: 'dem', exaggeration: 1.5 } : null);
    if (!skyMode) map.setPitch(terrainOn ? 58 : 35);
  }, [terrainOn, skyMode]);

  const orientListenerRef = useRef<((e: any) => void) | null>(null);

  const startDeviceOrientation = React.useCallback(async () => {
    try {
      const D: any = window.DeviceOrientationEvent;
      if (D?.requestPermission) {
        const perm = await D.requestPermission();
        if (perm !== 'granted') return;
      }
      if (!orientListenerRef.current) {
        const onOrient = (e: any) => {
          const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null);
          if (h != null && Number.isFinite(h)) {
            const next = ((h + (window.screen.orientation?.angle || 0)) % 360 + 360) % 360;
            setHeading(next);
          }
        };
        orientListenerRef.current = onOrient;
        window.addEventListener('deviceorientationabsolute', onOrient);
        window.addEventListener('deviceorientation', onOrient);
      }
    } catch {
      // ignore unsupported/blocked sensor APIs
    }
  }, []);

  // Automatically rotate globe with phone compass and fetch GPS when entering globe view
  useEffect(() => {
    if (step !== 'globe') return;
    const D: any = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission !== 'function') {
      void startDeviceOrientation();
    }
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        setMeCoords([p.coords.longitude, p.coords.latitude]);
        setPlaceLabel('आपका स्थान');
      },
      () => {},
    );
    return () => {
      if (orientListenerRef.current) {
        window.removeEventListener('deviceorientationabsolute', orientListenerRef.current);
        window.removeEventListener('deviceorientation', orientListenerRef.current);
        orientListenerRef.current = null;
      }
    };
  }, [step, startDeviceOrientation]);

  const activeNatalCards = useMemo(() => {
    if (!horoscope || selectedShrine === null) return [];
    return horoscope.ents
      .filter((e) => e.r === selectedShrine)
      .sort((a, b) => Number(Boolean(b.karaka)) - Number(Boolean(a.karaka)));
  }, [horoscope, selectedShrine]);

  const statusText = useMemo(() => {
    if (selectedShrine === null) return '';
    if (skyMode) return 'आकाश दर्शन · उँगली से घुमाएँ';
    const target: [number, number] = [SHRINES[selectedShrine][1], SHRINES[selectedShrine][2]];
    const br = bearingDeg(meCoords, target);
    const off = ((br - heading + 540) % 360) - 180;
    if (Math.abs(off) < 7) return `आप ${SHRINES[selectedShrine][0]} के सम्मुख हैं`;
    return `आप स्वयं ${Math.round(Math.abs(off))}° ${off > 0 ? 'दाएँ' : 'बाएँ'} घूमें`;
  }, [selectedShrine, skyMode, meCoords, heading]);

  return (
    <div className="dd-root">
      {/* Globe view */}
      {step === 'globe' && (
        <>
          <div className="dd-brand">
            <div className="dd-brand-mark">
              <span>ॐ</span>
              <i />
            </div>
            <div className="dd-brand-copy">
              <strong>धाम दिशा</strong>
              <small>DIVINE NAVIGATION SYSTEM</small>
            </div>
          </div>
          <div className="dd-status">
            <span className="dd-status-light" />
            <span>सिस्टम सक्रिय</span>
            <b>● LIVE</b>
          </div>
          <div ref={mapContainerRef} className="dd-map" />
          <div className="dd-top">
            <div className="dd-name">{statusText}</div>
            {aligned && !skyMode && (
              <div style={{ marginTop: 8, pointerEvents: 'auto' }}>
                <button
                  type="button"
                  className="dd-btn dd-btn-gold"
                  style={{ padding: '5px 14px', fontSize: 12 }}
                  onClick={() => setAudioPaused((p) => !p)}
                  title={audioTitle}
                >
                  {audioPlaying ? `❚❚ ${audioTitle} रोकें` : `▶ ${audioTitle}`}
                </button>
              </div>
            )}
            {aligned && activeNatalCards.length > 0 && (
              <div className="dd-deck">
                {activeNatalCards.map((c, idx) => (
                  <div
                    key={`${c.name}-${idx}`}
                    className="dd-mini-card"
                    onClick={() =>
                      setZoomHtml(
                        <>
                          <b>{c.name}</b>
                          <br />
                          <small>{c.karaka || c.cat}</small>
                          <br />
                          {RA[c.r]} {c.deg}°<br />
                          भाव {c.house} · D9 {c.d9}
                          <br />
                          {c.nak} {c.pada} · स्वामी {c.lord}
                        </>,
                      )
                    }
                  >
                    <b>{c.name}</b>
                    <br />
                    <small>{c.karaka || c.cat}</small>
                    <br />
                    {RA[c.r]} {c.deg}°<br />
                    भाव {c.house} · D9 {c.d9}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="dd-bot">
            <div className="dd-bot-label dd-desktop-only">NAVIGATION CONTROL</div>
            <input
              type="range"
              min={0}
              max={359}
              value={Math.round(heading)}
              onChange={(e) => setHeading(Number(e.target.value))}
              className="dd-slider dd-desktop-only"
              aria-label="दिशा नियंत्रण"
            />
            <button type="button" className="dd-btn dd-btn-gold" onClick={() => setStep('pick')}>
              धाम बदलें
            </button>
            <button type="button" className="dd-btn" onClick={() => setSkyMode((v) => !v)}>
              {skyMode ? 'धाम दर्शन' : 'आकाश'}
            </button>
            <button type="button" className="dd-btn" onClick={() => setTerrainOn((v) => !v)}>
              3D: {terrainOn ? 'चालू' : 'बंद'}
            </button>
          </div>
        </>
      )}

      {/* Shrine Picker view */}
      {step === 'pick' && horoscope && (
        <div className="dd-pick">
          <Starfield />
          <div className="dd-pick-inner">
            <div className="dd-kicker">✦ YOUR COSMIC JOURNEY ✦</div>
            <h2 className="dd-hello">{horoscope.who.name}, आज आप किस धाम से जुड़ना चाहेंगे?</h2>
            <p className="dd-subtitle">अपने PyJHora जन्म-पत्र और कारकों से जुड़े पावन धाम का चयन करें।</p>

            <button
              type="button"
              className="dd-btn dd-btn-gold"
              onClick={() =>
                setZoomHtml(
                  <>
                    <b>जन्म पत्रिका</b>
                    <br />
                    {horoscope.info.map(([a, b]) => (
                      <div key={a}>
                        {a}: {b}
                      </div>
                    ))}
                  </>,
                )
              }
            >
              मेरा जन्म पत्ता
            </button>

            {shrineGroups.map((group) => (
              <div key={group.title}>
                <h3 className="dd-section-title">{group.title}</h3>
                <div className="dd-grid">
                  {group.ids.map((i, idx) => {
                    const linked = group.mine[i] || [];
                    return (
                      <button
                        key={i}
                        type="button"
                        className="dd-shrine-card"
                        onClick={() => {
                          primeRamAudio();
                          void startDeviceOrientation();
                          setSelectedShrine(i);
                          setSkyMode(false);
                          setAligned(false);
                          setAudioPaused(false);
                          setStep('globe');
                        }}
                      >
                        <span className="dd-card-badge">DESTINATION // {String(idx + 1).padStart(2, '0')}</span>
                        <span className="dd-card-star">✦</span>
                        <img className="dd-shrine-img" loading="lazy" alt={SHRINES[i][0]} src={eoxThumb(SHRINES[i][1], SHRINES[i][2])} />
                        <span className="dd-shrine-title">{SHRINES[i][0]}</span>
                        {linked.length > 0 ? (
                          <>
                            <div className="dd-karaka-head">
                              <span>ASTRAL CONNECTION</span>
                              <b>{String(linked.length).padStart(2, '0')} LINK{linked.length > 1 ? 'S' : ''}</b>
                            </div>
                            <div className="dd-karaka-list">
                              {linked.map((e, n) => (
                                <div key={`${e.name}-${n}`} className="dd-karaka-panel">
                                  <b>{e.name}</b>
                                  <br />
                                  <small>{e.karaka || e.cat}</small>
                                  <br />
                                  {RA[e.r]} {e.deg}°<br />
                                  भाव {e.house} · D9 {e.d9}
                                  <br />
                                  {e.nak} {e.pada} · स्वामी {e.lord}
                                </div>
                              ))}
                            </div>
                          </>
                        ) : (
                          <div className="dd-dest-cta">
                            <span>✧</span>
                            <b>धाम का अन्वेषण करें</b>
                            <small>EXPLORE</small>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
              <button type="button" className="dd-btn dd-btn-gold" onClick={() => navigate('/compass')}>
                ← कम्पास पर लौटें
              </button>
              <button type="button" className="dd-btn" onClick={() => { setQi(0); setStep('form'); }}>
                नया जन्म विवरण
              </button>
            </div>
            <p style={{ marginTop: 14, color: '#8192ae', fontSize: 11 }}>
              गणना: PyJHora (Drik Siddhant · Pushya Paksha Ayanamsa)
            </p>
          </div>
        </div>
      )}

      {/* Pre-filled 4-step Onboarding view */}
      {step === 'form' && (
        <div className="dd-form">
          <Starfield />
          <div className="dd-form-inner">
            <div className="dd-form-emblem">✧</div>
            <div style={{ font: "700 10px 'Rajdhani', sans-serif", letterSpacing: '0.28em', color: 'var(--dd-cyan)' }}>
              COSMIC PROFILE SETUP
            </div>
            <span className="dd-step-pill">{qi + 1} / 4</span>
            <h2 style={{ fontSize: 'clamp(24px,5vw,32px)', margin: 0 }}>{QUESTIONS[qi][2]}</h2>
            <p style={{ color: '#a9b8d0', fontSize: 13, margin: 0 }}>{formMsg || QUESTIONS[qi][3]}</p>
            <input
              type={QUESTIONS[qi][1]}
              className="dd-input"
              value={String(profile[QUESTIONS[qi][0]] || '')}
              onChange={(e) => setProfile((prev) => ({ ...prev, [QUESTIONS[qi][0]]: e.target.value }))}
              placeholder={QUESTIONS[qi][2]}
            />
            {qi === 3 && profile.latitude !== undefined && (
              <span style={{ color: '#8feaff', fontSize: 12 }}>✓ प्रोफ़ाइल से चुना गया</span>
            )}
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="dd-btn" onClick={() => qi > 0 && setQi(qi - 1)}>
                पीछे
              </button>
              <button type="button" className="dd-btn dd-btn-primary" disabled={calculating} onClick={() => void handleNext()}>
                {calculating ? 'गणना हो रही है…' : qi === 3 ? 'मेरा आकाश खोलें' : 'आगे'}
              </button>
            </div>
            <button type="button" className="dd-btn dd-btn-gold" onClick={() => navigate('/compass')}>
              ← कम्पास पर लौटें
            </button>
            <small style={{ color: '#7586a2', fontSize: 11 }}>
              जन्म विवरण गणना के लिए PyJHora engine (Drik Siddhant) को भेजा जाता है।
            </small>
          </div>
        </div>
      )}

      {/* Zoomed Card Modal */}
      {zoomHtml && (
        <div className="dd-big-modal" onClick={() => setZoomHtml(null)}>
          <div className="dd-big-card">
            {zoomHtml}
            <div style={{ marginTop: 14, color: 'var(--dd-cyan)', fontSize: 11 }}>बंद करने के लिए छुएँ</div>
          </div>
        </div>
      )}
    </div>
  );
};
