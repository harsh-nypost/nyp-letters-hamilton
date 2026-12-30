export type AudienceName =
  | 'Morning Report'
  | 'Page Six'
  | 'California Morning Report'
  | 'Sports';

export const AUDIENCES: AudienceName[] = [
  'Morning Report',
  'Page Six',
  'California Morning Report',
  'Sports',
];

export type MediaContext =
  | 'hero'
  | 'inline'
  | 'author'
  | 'recirculation'
  | 'ad'
  | 'icon';

export interface MediaCandidate {
  id: string;
  url: string;
  caption: string;
  credit: string;
  alt: string;
  context: MediaContext;
  keep: boolean;
  reason: string;
}

export interface ParsedArticle {
  id: string;
  url: string;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  publishedAt: string;
  section: string;
  bodyParagraphs: string[];
  keyQuotes: string[];
  keyFacts: string[];
  keptMedia: MediaCandidate[];
  excludedMedia: MediaCandidate[];
  sourceMode: 'live-api' | 'web-scrape';
  postId?: string | null;
  restApiEndpoint?: string | null;
  restApiResponse?: Record<string, unknown> | null;
}

export interface StoryBlock {
  id: string;
  kicker: string;
  headline: string;
  articleUrl: string;
  sourceTitle: string;
  narrativeText: string;
  verbatimQuote?: string;
  mediaUrl?: string;
  mediaCaption?: string;
  mediaCredit?: string;
}

export type MotionStyle =
  | 'kinetic-headline'
  | 'ticker-pulse'
  | 'spotlight-pan'
  | 'scoreboard-flip';

export interface AnimationSceneSpec {
  themeAccent: string;
  motionStyle: MotionStyle;
  bannerKicker: string;
  bannerHeadline: string;
  bannerSubhead: string;
  statCalloutLabel: string;
  statCalloutValue: string;
  slideCaptions: string[];
  imageUrls: string[];
}

export type RichTier = 'dressed' | 'animated' | 'showpiece';

export interface SpecSheetFact {
  label: string;
  value: string;
}

export interface TimelineEvent {
  step: number;
  heading: string;
  text: string;
  mediaUrl?: string;
  mediaCaption?: string;
}

export interface RouteStop {
  label: string;
  mile: string;
  text: string;
  isLandmark?: boolean;
}

export type CarrierMotif =
  | 'drone'
  | 'train'
  | 'ship'
  | 'car'
  | 'basketball'
  | 'rocket'
  | 'gavel'
  | 'plane'
  | 'spotlight'
  | 'beacon';

export type StorySetting =
  | 'subway-tunnel'
  | 'city-night'
  | 'arena-court'
  | 'gala-ballroom'
  | 'coastal-highway'
  | 'courtroom'
  | 'open-sea'
  | 'sky-horizon'
  | 'launch-pad'
  | 'newsroom-grid';

export type StoryMotionMechanic =
  | 'route-transit'
  | 'scoreboard-run'
  | 'red-carpet-flash'
  | 'highway-corridor'
  | 'dossier-stamp'
  | 'flight-track'
  | 'pulse-chart';

export interface StoryPalette {
  name: string;
  backdrop: string;
  backdropAlt: string;
  primaryBand: string;
  primaryInk: string;
  accentBand: string;
  accentInk: string;
  paperBand: string;
  paperInk: string;
  stageTint: string;
  lineColor: string;
}

export interface StoryAnimationBeat {
  phase: 'opening' | 'spotlight' | 'turning-point' | 'journey';
  caption: string;
  visualAction: string;
}

export interface StoryMotionPlan {
  setting: StorySetting;
  carrierMotif: CarrierMotif;
  carrierLabel: string;
  mechanic: StoryMotionMechanic;
  motionSummary: string;
  spotlightTitle: string;
  journeyLabel: string;
  journeyStart: number;
  journeyEnd: number;
  beats?: StoryAnimationBeat[];
}

export interface NewsletterDraft {
  id: string;
  topicName: string;
  audience: AudienceName;
  editorPrompt: string;
  articleUrls: string[];
  subjectLine: string;
  preheader: string;
  kicker: string;
  heroHeadline: string;
  heroSubhead: string;
  leadBody: string[];
  pullQuote: string;
  secondaryQuote?: string;
  storyBlocks: StoryBlock[];
  quickHits: string[];
  signOff: string;
  animationSpec: AnimationSceneSpec;
  gifDataUrl?: string;
  richTier?: RichTier;
  carrierMotif?: CarrierMotif;
  carrierLabel?: string;
  palette?: StoryPalette;
  motionPlan?: StoryMotionPlan;
  byline?: string;
  bylineDate?: string;
  bigNumberValue?: string;
  bigNumberLabel?: string;
  bigNumberContext?: string;
  specSheetFacts?: SpecSheetFact[];
  timelineEvents?: TimelineEvent[];
  routeStops?: RouteStop[];
  splitStatLine?: string;
  illustrationNote?: string;
  canonicalUrl?: string;
  status: 'draft' | 'ready' | 'sent' | 'archived';
  updatedAt: string;
}

export interface GlobalGuides {
  styleGuide: string;
  layoutGuide: string;
  audienceVoices: Record<AudienceName, string>;
}

export interface NypApiSettings {
  apiBaseUrl: string;
  apiKey: string;
  middlewareBuildUrl: string;
}

export interface MiddlewareVisualDirection {
  tone: string;
  setting: StorySetting;
  carrierMotif: CarrierMotif;
  mechanic: StoryMotionMechanic;
  motionSummary: string;
}

export interface MiddlewareArticleEntry {
  id: string;
  articleUrl: string;
  postId: string;
  slug: string;
  sourceMode: 'live-api' | 'web-scrape';
  restApiEndpoint: string;
  restApiResponse: Record<string, unknown> | null;
  parsed: {
    title: string;
    subtitle: string;
    author: string;
    publishedAt: string;
    section: string;
    bodyParagraphs: string[];
    keyQuotes: string[];
    keyFacts: string[];
  };
  strippedMedia: {
    kept: MediaCandidate[];
    excluded: MediaCandidate[];
  };
}

export interface MiddlewarePayloadV1_1 {
  schemaVersion: '1.1';
  generatedAt: string;
  audience: AudienceName;
  topicName: string;
  editorialDirection: {
    prompt: string;
    styleGuide: string;
    layoutGuide: string;
    audienceVoice: string;
    visualDirection: MiddlewareVisualDirection;
  };
  articleLinks: string[];
  articles: MiddlewareArticleEntry[];
}

export interface MiddlewareGuideDigest {
  sha256: string;
  chars: number;
}

export interface MiddlewareVisualScene {
  type: string;
  mechanic: string;
  setting: string;
  carrierMotif: string;
  motionSummary: string;
  facts: unknown[];
  status: string;
}

export interface MiddlewareVisualPlan {
  palette: string;
  tone: string;
  scenes: MiddlewareVisualScene[];
}

export interface MiddlewareBuildArticleRef {
  id: string;
  postId: string | null;
  articleUrl: string;
  articleHash: string;
}

export interface MiddlewareBuildResponse {
  buildId: string;
  editionId: string;
  audience: AudienceName | string;
  topicName: string;
  schemaVersion: string;
  editorialDirection?: {
    prompt: string;
    audienceVoice: string;
    styleGuide?: MiddlewareGuideDigest;
    layoutGuide?: MiddlewareGuideDigest;
    visualDirection?: Partial<MiddlewareVisualDirection>;
  };
  visualPlan?: MiddlewareVisualPlan;
  generatedAt?: string;
  articles?: MiddlewareBuildArticleRef[];
  createdAt?: string;
  status: string;
  checks?: Record<string, boolean>;
  warnings?: string[];
  fileNames?: string[];
  sizes?: Record<string, number>;
  files?: Record<string, string>;
}

export interface SavedBuildRecord {
  id: string;
  buildId: string;
  editionId: string;
  audience: AudienceName;
  topicName: string;
  editorPrompt: string;
  articleUrls: string[];
  status: 'draft' | 'ready' | 'sent' | 'archived';
  response: MiddlewareBuildResponse;
  webIndexHtml?: string;
  updatedAt: string;
}
