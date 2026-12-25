/** What a trace is told on every frame. Add a new one by writing a file like these and listing it in index.ts. */
export type Tick = {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Screen position of the reader on the track. */
  y: number;
  /** Start and end of the track. */
  top: number;
  bottom: number;
  /** 0..1 of the story, already eased. */
  p: number;
  /** Chapter being read, counted from 0, and how far into it. */
  chapter: number;
  within: number;
  /** Screen positions of the chapter marks. */
  marks: number[];
  /** Pixels per second along the track, signed. */
  speed: number;
  /** Seconds since the last movement. */
  idle: number;
  t: number;
  dt: number;
  /** Narrow strip on phones. */
  slim: boolean;
  still: boolean;
};
export type Trace = {
  /** Called when the size changes. */
  size?: (w: number, h: number, slim: boolean) => void;
  draw: (k: Tick) => void;
  /** Its pictures have arrived. */
  ready: () => boolean;
};
export type MakeTrace = () => Trace;
