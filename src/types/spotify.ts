export interface SpotifyImage {
  url: string;
  height: number | null;
  width: number | null;
}

export interface SpotifyExternalUrls {
  spotify: string;
}

export interface SpotifyArtistSimplified {
  id: string;
  name: string;
  uri: string;
  external_urls: SpotifyExternalUrls;
}

export interface SpotifyArtist extends SpotifyArtistSimplified {
  genres: string[];
  popularity: number;
  images: SpotifyImage[];
  followers: { total: number };
}

export interface SpotifyAlbumSimplified {
  id: string;
  name: string;
  uri: string;
  album_type: string;
  release_date: string;
  total_tracks: number;
  artists: SpotifyArtistSimplified[];
  images: SpotifyImage[];
  external_urls: SpotifyExternalUrls;
}

export interface SpotifyTrack {
  id: string;
  name: string;
  uri: string;
  duration_ms: number;
  track_number: number;
  disc_number: number;
  explicit: boolean;
  popularity: number;
  artists: SpotifyArtistSimplified[];
  album: SpotifyAlbumSimplified;
  external_urls: SpotifyExternalUrls;
  is_local: boolean;
}

export interface SpotifyPlaylistTrack {
  added_at: string;
  added_by: { id: string; uri: string };
  track: SpotifyTrack;
}

export interface SpotifyPlaylistSimplified {
  id: string;
  name: string;
  uri: string;
  description: string | null;
  public: boolean | null;
  collaborative: boolean;
  owner: { id: string; display_name: string | null; uri: string };
  tracks: { total: number };
  images: SpotifyImage[];
  external_urls: SpotifyExternalUrls;
}

export interface SpotifyPagingObject<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  next: string | null;
  previous: string | null;
}

export interface SpotifyCursorPagingObject<T> {
  items: T[];
  total?: number;
  limit: number;
  next: string | null;
  cursors: {
    after?: string;
    before?: string;
  } | null;
}

export interface SpotifySavedTrack {
  added_at: string;
  track: SpotifyTrack;
}

export interface SpotifyPlayHistory {
  track: SpotifyTrack;
  played_at: string;
  context: {
    type: string;
    uri: string;
    external_urls: SpotifyExternalUrls;
  } | null;
}

export interface SpotifyDevice {
  id: string | null;
  is_active: boolean;
  is_restricted: boolean;
  name: string;
  type: string;
  volume_percent: number | null;
}

export interface SpotifyPlaybackState {
  device: SpotifyDevice;
  repeat_state: "off" | "track" | "context";
  shuffle_state: boolean;
  timestamp: number;
  progress_ms: number | null;
  is_playing: boolean;
  item: SpotifyTrack | null;
  currently_playing_type: string;
  context: {
    type: string;
    uri: string;
    external_urls: SpotifyExternalUrls;
  } | null;
}

export interface SpotifySearchResult {
  tracks?: SpotifyPagingObject<SpotifyTrack>;
  artists?: SpotifyPagingObject<SpotifyArtist>;
  albums?: SpotifyPagingObject<SpotifyAlbumSimplified>;
  playlists?: SpotifyPagingObject<SpotifyPlaylistSimplified>;
}

export interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  scope: string;
  expires_in: number;
  refresh_token?: string;
}

export interface StoredTokens {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  client_id: string;
  client_secret: string;
}

export interface SpotifyUserProfile {
  id: string;
  display_name: string | null;
  email: string;
  country: string;
  product: string;
  uri: string;
}
