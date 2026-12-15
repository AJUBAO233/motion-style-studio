export type AspectRatio = '16:9' | '9:16';
export type PermissionMode = 'full' | 'accept-edits';
export type KitCategory = 'sticker' | 'icon' | 'card' | 'title' | 'transition' | 'bg';
export type KitFormat = 'svg' | 'tsx';
export type PinStatus = 'open' | 'resolved';

export interface StyleColors {
  canvasBg: string;
  canvasPanel: string;
  canvasText: string;
  canvasMuted: string;
  cardBg: string;
  cardBgAlt: string;
  cardText: string;
  cardMuted: string;
  ink: string;
  accentPrimary: string;
  accentSecondary: string;
  accentText: string;
  highlightBg: string;
  shadowColor: string;
  subtitleFill: string;
  subtitleStroke: string;
}

export interface StyleTypography {
  display: string;
  body: string;
  mono: string;
  note: string;
}

export interface StyleSurface {
  strokeWidth: number;
  radius: number;
  wobble: number;
  grain: number;
  shadowStyle: string;
  shadowOffset: number;
  patternStyle: string;
}

export interface StyleChrome {
  hudVariant: string;
  pipVariant: string;
  highlightStyle: string;
}

export interface StyleMotion {
  speed: number;
  springBounce: number;
  boilingFps: number;
  focusDimOpacity: number;
  cameraZoom: number;
  feelNote: string;
}

export interface StyleSvgSlots {
  canvasOverlaySvg: string;
  badgeMarkSvg: string;
  stampSvg: string;
}

export interface StyleDna {
  avoid: string[];
  sfxStyle: string;
}

export interface StylePack {
  version: string;
  builtin: boolean;
  featureKit?: string;
  id: string;
  name: string;
  tagline: string;
  moodTags: string[];
  colors: StyleColors;
  typography: StyleTypography;
  surface: StyleSurface;
  chrome: StyleChrome;
  motion: StyleMotion;
  svgSlots: StyleSvgSlots;
  dna: StyleDna;
}

export interface KitAsset {
  id: string;
  name: string;
  category: KitCategory;
  format: KitFormat | 'html';
  engine?: string;
  tags: string[];
  description: string;
  previewSvg: string;
  codeRelPath?: string;
  code: string;
  enabled: boolean;
  sourceProject?: string;
  createdAt?: string;
}

export interface StyleKit {
  version: string;
  stylePackId: string;
  stylePackName: string;
  assets: KitAsset[];
}

export interface SubtitleItem {
  id: number;
  startSec: number;
  endSec: number;
  text: string;
}

export interface MediaFile {
  relPath: string;
  name: string;
  kind: 'video' | 'image';
  sizeBytes: number;
  mtimeMs: number;
}

export interface OutputFile {
  relPath: string;
  name: string;
  sizeBytes: number;
  mtimeMs: number;
}

export interface ReviewPin {
  id: string;
  timeSec: number;
  category: string;
  note: string;
  status: PinStatus;
  createdAt: string;
}

export interface ProjectEntry {
  id: string;
  name: string;
  dirPath: string;
  managed: boolean;
  aspectRatio: AspectRatio;
  stylePackId: string;
  stylePackName: string;
  conversationId: string;
  createdAt: string;
  updatedAt: string;
  missing?: boolean;
}

export interface ProjectScan {
  aRoll: MediaFile | null;
  srtPath: string;
  srtCount: number;
  durationSec: number;
  brolls: MediaFile[];
  outputs: OutputFile[];
  remotionDir: string;
  hasPlanMd: boolean;
}

export interface ProjectDetail {
  entry: ProjectEntry;
  scan: ProjectScan;
  brief: string;
  planMd: string;
  subtitles: SubtitleItem[];
  reviewPins: ReviewPin[];
  stylePack: StylePack | null;
}

export interface PreferenceItem {
  id: string;
  scope: 'global' | 'style';
  stylePackId: string;
  stylePackName: string;
  category: string;
  title: string;
  rule: string;
  enabled: boolean;
  source: 'manual' | 'distilled' | 'preset';
  createdAt: string;
}

export interface AgyModel {
  id: string;
  label: string;
}

export interface PreviewStatus {
  running: boolean;
  status?: 'starting' | 'running' | 'stopped' | 'exited';
  port?: number;
  url?: string;
  dir?: string;
  startedAt?: string;
  logs?: string[];
}

export interface AgentEvent {
  type: 'status' | 'init' | 'delta' | 'step' | 'result' | 'log' | 'stderr' | 'error' | 'done';
  text?: string;
  stepIndex?: number;
  stepType?: string;
  state?: string;
  toolName?: string;
  conversationId?: string;
  model?: string;
  status?: string;
  response?: string;
  durationSeconds?: number;
  percent?: number;
  exitCode?: number;
  outFile?: string;
  outDir?: string;
  ts?: number;
}

export interface HarvestCandidate {
  name: string;
  category: KitCategory;
  format: KitFormat;
  tags: string[];
  description: string;
  sourceFile?: string;
  previewSvg: string;
  code: string;
}

export interface DistillCandidate {
  scope: 'global' | 'style';
  category: string;
  title: string;
  rule: string;
  reason: string;
}
