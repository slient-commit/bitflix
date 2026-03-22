export interface PlayerResponse {
  videoUrl: string;
  subtitles: Subtitle[];
  files: VideoFile[];
}

export interface Subtitle {
  name: string;
  url: string;
  symbol: string;
}

export interface VideoFile {
  name: string;
  url: string;
}
