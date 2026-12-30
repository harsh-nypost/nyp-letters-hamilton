import type {
  AudienceName,
  CarrierMotif,
  NewsletterDraft,
  StoryMotionMechanic,
  StoryMotionPlan,
  StoryPalette,
  StorySetting,
} from '../types/newsletter';

export const SETTING_LABELS: Record<StorySetting, string> = {
  'subway-tunnel': 'Subway Tunnel',
  'city-night': 'City Skyline',
  'arena-court': 'Arena Hardwood',
  'gala-ballroom': 'Velvet Gala',
  'coastal-highway': 'Coastal Highway',
  courtroom: 'Courtroom Docket',
  'open-sea': 'Open Water',
  'sky-horizon': 'Airspace Horizon',
  'launch-pad': 'Night Launch Pad',
  'newsroom-grid': 'Editorial Grid',
};

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function sanitizeHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  let clean = hex.replace('#', '');
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function getReadableInk(bgHex: string): '#1c2026' | '#f4f2ec' {
  if (!HEX_COLOR_RE.test(bgHex)) return '#f4f2ec';
  const [r, g, b] = hexToRgb(bgHex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.42 ? '#1c2026' : '#f4f2ec';
}

export const STORY_PRESET_PALETTES: Record<StorySetting, StoryPalette> = {
  'subway-tunnel': {
    name: 'Subway Slate & Pine',
    backdrop: '#1d242c',
    backdropAlt: '#28323e',
    primaryBand: '#274c43',
    primaryInk: '#f4f2ec',
    accentBand: '#e9e2c7',
    accentInk: '#1c2026',
    paperBand: '#f3f1ec',
    paperInk: '#1e242b',
    stageTint: '#242d37',
    lineColor: '#a63f3d',
  },
  'city-night': {
    name: 'Midtown Slate & Warm Sand',
    backdrop: '#1e232d',
    backdropAlt: '#2c3340',
    primaryBand: '#5d3230',
    primaryInk: '#f4f2ec',
    accentBand: '#ebe0c9',
    accentInk: '#1c2026',
    paperBand: '#f4f1eb',
    paperInk: '#1f2329',
    stageTint: '#252c38',
    lineColor: '#a84944',
  },
  'arena-court': {
    name: 'Arena Slate & Sandstone',
    backdrop: '#1a2230',
    backdropAlt: '#263246',
    primaryBand: '#284b6b',
    primaryInk: '#f4f2ec',
    accentBand: '#ecdcc9',
    accentInk: '#1c2026',
    paperBand: '#f4f0e8',
    paperInk: '#1c222b',
    stageTint: '#202a3b',
    lineColor: '#c47949',
  },
  'gala-ballroom': {
    name: 'Velvet Plum & Linen',
    backdrop: '#271e26',
    backdropAlt: '#382a36',
    primaryBand: '#592f3e',
    primaryInk: '#f5f1ea',
    accentBand: '#efe5d8',
    accentInk: '#241c23',
    paperBand: '#f6f2eb',
    paperInk: '#241c23',
    stageTint: '#30242e',
    lineColor: '#b59257',
  },
  'coastal-highway': {
    name: 'Pacific Mist & Clay',
    backdrop: '#22303c',
    backdropAlt: '#314454',
    primaryBand: '#754837',
    primaryInk: '#f4f1eb',
    accentBand: '#ede2cf',
    accentInk: '#1e262e',
    paperBand: '#f5f0e7',
    paperInk: '#1e262e',
    stageTint: '#2a3a48',
    lineColor: '#b66e48',
  },
  courtroom: {
    name: 'Federal Slate & Parchment',
    backdrop: '#21272e',
    backdropAlt: '#303942',
    primaryBand: '#334352',
    primaryInk: '#f3f1ec',
    accentBand: '#eae2d3',
    accentInk: '#1d2228',
    paperBand: '#f3efe7',
    paperInk: '#1d2228',
    stageTint: '#283038',
    lineColor: '#8d4c48',
  },
  'open-sea': {
    name: 'Sea Mist & Driftwood',
    backdrop: '#173247',
    backdropAlt: '#244963',
    primaryBand: '#2d526b',
    primaryInk: '#f2f0ea',
    accentBand: '#e9e1cf',
    accentInk: '#1a2733',
    paperBand: '#f2ede1',
    paperInk: '#1a2733',
    stageTint: '#1e3e56',
    lineColor: '#b56140',
  },
  'sky-horizon': {
    name: 'Cloud Slate & Soft Sand',
    backdrop: '#1c2e40',
    backdropAlt: '#2c465e',
    primaryBand: '#32506b',
    primaryInk: '#f3f2ee',
    accentBand: '#e8e2d5',
    accentInk: '#1a2632',
    paperBand: '#f2f4f5',
    paperInk: '#1a2632',
    stageTint: '#243a4f',
    lineColor: '#ba7348',
  },
  'launch-pad': {
    name: 'Twilight Slate & Copper',
    backdrop: '#171d26',
    backdropAlt: '#252f3d',
    primaryBand: '#2b3648',
    primaryInk: '#f2f1ed',
    accentBand: '#e6e2dc',
    accentInk: '#1b2029',
    paperBand: '#f2f3f5',
    paperInk: '#1b2029',
    stageTint: '#1f2733',
    lineColor: '#bf7248',
  },
  'newsroom-grid': {
    name: 'Broadsheet Charcoal & Stone',
    backdrop: '#22211f',
    backdropAlt: '#312f2c',
    primaryBand: '#473836',
    primaryInk: '#f4f2ec',
    accentBand: '#ebe4d6',
    accentInk: '#1f1e1c',
    paperBand: '#f5f2ec',
    paperInk: '#1f1e1c',
    stageTint: '#2a2825',
    lineColor: '#9c403c',
  },
};

export function inferStoryMotionPlan(
  text: string,
  audience?: AudienceName
): StoryMotionPlan {
  const hay = (text || '').toLowerCase();

  if (/\b(drone|drones|uav|airspace)\b/.test(hay)) {
    const overWater = /\b(sea|ocean|strait|island|coast|havana|key west|harbor|water)\b/.test(hay);
    return {
      setting: overWater ? 'open-sea' : 'sky-horizon',
      carrierMotif: 'drone',
      carrierLabel: 'Aircraft',
      mechanic: 'flight-track',
      motionSummary: 'Tracks the aircraft along its reported corridor with altitude and distance checkpoints.',
      spotlightTitle: 'FLIGHT PROFILE',
      journeyLabel: 'MILES',
      journeyStart: 0,
      journeyEnd: 90,
    };
  }
  if (/\b(plane|jet|boeing|airbus|flight|airline|airport|runway|jfk|lga|ewr|aviation|helicopter)\b/.test(hay)) {
    return {
      setting: 'sky-horizon',
      carrierMotif: 'plane',
      carrierLabel: 'Flight Track',
      mechanic: 'flight-track',
      motionSummary: 'Follows the reported flight path through airspace checkpoints.',
      spotlightTitle: 'FLIGHT CORRIDOR',
      journeyLabel: 'MILES',
      journeyStart: 0,
      journeyEnd: 100,
    };
  }
  if (/\b(rocket|missile|launch|spacex|nasa|orbit|satellite)\b/.test(hay)) {
    return {
      setting: 'launch-pad',
      carrierMotif: 'rocket',
      carrierLabel: 'Launch Trajectory',
      mechanic: 'flight-track',
      motionSummary: 'Follows the ascent arc from ignition through orbital checkpoints.',
      spotlightTitle: 'ASCENT PROFILE',
      journeyLabel: 'ALT',
      journeyStart: 0,
      journeyEnd: 100,
    };
  }
  if (/\b(knicks|nets|celtics|nba|basketball|dunk|garden|msg|quarter|playoff|tipoff|rebound|hoops|score)\b/.test(hay) || audience === 'Sports') {
    return {
      setting: 'arena-court',
      carrierMotif: 'basketball',
      carrierLabel: 'Fourth-Quarter Drive',
      mechanic: 'scoreboard-run',
      motionSummary: 'Mirrors the closing run across the hardwood court with a live score-and-possession readout.',
      spotlightTitle: 'CLOSING RUN',
      journeyLabel: 'POINTS',
      journeyStart: 0,
      journeyEnd: 114,
    };
  }
  if (/\b(gala|carpet|couture|fashion|benefit|townhouse|celebrity|party|seating|chandelier|caviar|vip|met gala)\b/.test(hay) || audience === 'Page Six') {
    return {
      setting: 'gala-ballroom',
      carrierMotif: 'spotlight',
      carrierLabel: 'Evening Spotlight',
      mechanic: 'red-carpet-flash',
      motionSummary: 'Sweeps soft flashbulb light and a roving spotlight down the red-carpet seating sequence.',
      spotlightTitle: 'INSIDE THE ROOM',
      journeyLabel: 'STOP',
      journeyStart: 1,
      journeyEnd: 4,
    };
  }
  if (/\b(pch|pacific coast|malibu|caltrans|highway|freeway|bluff|canyon|coastline|beach)\b/.test(hay) || audience === 'California Morning Report') {
    return {
      setting: 'coastal-highway',
      carrierMotif: 'car',
      carrierLabel: 'Corridor Flow',
      mechanic: 'highway-corridor',
      motionSummary: 'Moves traffic along the coastal highway corridor with lane reopening and delay markers.',
      spotlightTitle: 'CORRIDOR STATUS',
      journeyLabel: 'MILE',
      journeyStart: 0,
      journeyEnd: 21,
    };
  }
  if (/\b(subway|mta|metro-north|lirr|nj transit|amtrak|train|trains|grand central|penn station|commuter|straphanger|rail|lexington)\b/.test(hay)) {
    return {
      setting: 'subway-tunnel',
      carrierMotif: 'train',
      carrierLabel: 'Express Line',
      mechanic: 'route-transit',
      motionSummary: 'Moves an express train along the station line as rush-hour dwell times and ridership climb.',
      spotlightTitle: 'MORNING PEAK',
      journeyLabel: 'STOP',
      journeyStart: 1,
      journeyEnd: 4,
    };
  }
  if (/\b(ship|boat|ferry|yacht|vessel|coast guard|harbor|port|submarine|cruise)\b/.test(hay)) {
    return {
      setting: 'open-sea',
      carrierMotif: 'ship',
      carrierLabel: 'Vessel Track',
      mechanic: 'flight-track',
      motionSummary: 'Plots the vessel across maritime checkpoints.',
      spotlightTitle: 'MARITIME TRACK',
      journeyLabel: 'NM',
      journeyStart: 0,
      journeyEnd: 50,
    };
  }
  if (/\b(judge|court|lawsuit|filing|injunction|indictment|verdict|trial|prosecutor|supreme court|gavel|ruling)\b/.test(hay)) {
    return {
      setting: 'courtroom',
      carrierMotif: 'gavel',
      carrierLabel: 'Case Docket',
      mechanic: 'dossier-stamp',
      motionSummary: 'Steps through each legal filing and ruling like an animated court docket.',
      spotlightTitle: 'CASE BRIEF',
      journeyLabel: 'FILING',
      journeyStart: 1,
      journeyEnd: 4,
    };
  }
  if (/\b(toll|traffic|bridge|tunnel|drivers|truck|van|street|avenue|midtown|manhattan|skyline|nightlife|borough)\b/.test(hay)) {
    return {
      setting: 'city-night',
      carrierMotif: 'car',
      carrierLabel: 'Street Grid',
      mechanic: 'highway-corridor',
      motionSummary: 'Tracks movement along the city corridor through each reported checkpoint.',
      spotlightTitle: 'CORRIDOR SNAPSHOT',
      journeyLabel: 'ZONE',
      journeyStart: 1,
      journeyEnd: 3,
    };
  }
  return {
    setting: 'newsroom-grid',
    carrierMotif: 'beacon',
    carrierLabel: 'Story Signal',
    mechanic: 'pulse-chart',
    motionSummary: 'Guides the reader through the reporting with crisp pulse markers and data transitions.',
    spotlightTitle: 'KEY TAKEAWAYS',
    journeyLabel: 'BEAT',
    journeyStart: 1,
    journeyEnd: 4,
  };
}

export function sanitizeStoryPalette(
  raw: Partial<StoryPalette> | undefined,
  fallback: StoryPalette
): StoryPalette {
  const backdrop = sanitizeHex(raw?.backdrop, fallback.backdrop);
  const backdropAlt = sanitizeHex(raw?.backdropAlt, fallback.backdropAlt);
  const primaryBand = sanitizeHex(raw?.primaryBand, fallback.primaryBand);
  const accentBand = sanitizeHex(raw?.accentBand, fallback.accentBand);
  const paperBand = sanitizeHex(raw?.paperBand, fallback.paperBand);
  const stageTint = sanitizeHex(raw?.stageTint, fallback.stageTint);
  const lineColor = sanitizeHex(raw?.lineColor, fallback.lineColor);

  return {
    name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim() : fallback.name,
    backdrop,
    backdropAlt,
    primaryBand,
    primaryInk: sanitizeHex(raw?.primaryInk, getReadableInk(primaryBand)),
    accentBand,
    accentInk: sanitizeHex(raw?.accentInk, getReadableInk(accentBand)),
    paperBand,
    paperInk: sanitizeHex(raw?.paperInk, getReadableInk(paperBand)),
    stageTint,
    lineColor,
  };
}

export function resolveDraftMotionAndPalette(draft: NewsletterDraft): {
  motionPlan: StoryMotionPlan;
  palette: StoryPalette;
} {
  const sourceText = [
    draft.topicName,
    draft.heroHeadline,
    draft.heroSubhead,
    draft.editorPrompt,
    ...(draft.leadBody || []).slice(0, 2),
  ].join(' ');
  const inferred = inferStoryMotionPlan(sourceText, draft.audience);

  const validSettings = new Set<StorySetting>(Object.keys(SETTING_LABELS) as StorySetting[]);
  const validMechanics = new Set<StoryMotionMechanic>([
    'route-transit',
    'scoreboard-run',
    'red-carpet-flash',
    'highway-corridor',
    'dossier-stamp',
    'flight-track',
    'pulse-chart',
  ]);
  const validMotifs = new Set<CarrierMotif>([
    'drone',
    'train',
    'ship',
    'car',
    'basketball',
    'rocket',
    'gavel',
    'plane',
    'spotlight',
    'beacon',
  ]);

  const mp = draft.motionPlan;
  const setting: StorySetting =
    mp?.setting && validSettings.has(mp.setting) ? mp.setting : inferred.setting;
  const mechanic: StoryMotionMechanic =
    mp?.mechanic && validMechanics.has(mp.mechanic) ? mp.mechanic : inferred.mechanic;
  const motifCandidate = mp?.carrierMotif || draft.carrierMotif;
  const carrierMotif: CarrierMotif =
    motifCandidate && validMotifs.has(motifCandidate) ? motifCandidate : inferred.carrierMotif;

  const stopMax =
    draft.routeStops && draft.routeStops.length > 0
      ? Math.max(
          ...draft.routeStops.map((s) => {
            const n = parseFloat(String(s.mile).replace(/[^0-9.-]/g, ''));
            return Number.isFinite(n) ? n : 0;
          }),
          0
        )
      : 0;

  const motionPlan: StoryMotionPlan = {
    setting,
    carrierMotif,
    carrierLabel: mp?.carrierLabel || draft.carrierLabel || inferred.carrierLabel,
    mechanic,
    motionSummary: mp?.motionSummary || inferred.motionSummary,
    spotlightTitle: mp?.spotlightTitle || inferred.spotlightTitle,
    journeyLabel: mp?.journeyLabel || inferred.journeyLabel,
    journeyStart: typeof mp?.journeyStart === 'number' ? mp.journeyStart : inferred.journeyStart,
    journeyEnd:
      typeof mp?.journeyEnd === 'number' && mp.journeyEnd > 0
        ? mp.journeyEnd
        : stopMax > 0
          ? stopMax
          : inferred.journeyEnd,
    beats: mp?.beats && mp.beats.length > 0 ? mp.beats : undefined,
  };

  const preset = STORY_PRESET_PALETTES[setting] || STORY_PRESET_PALETTES['newsroom-grid'];
  const palette = sanitizeStoryPalette(draft.palette, preset);

  return { motionPlan, palette };
}
