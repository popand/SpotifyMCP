import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SpotifyClient } from "../api/client.js";
import { registerSearchMusic } from "./search-music.js";
import { registerGetUserPlaylists } from "./get-user-playlists.js";
import { registerGetPlaylistTracks } from "./get-playlist-tracks.js";
import { registerCreatePlaylist } from "./create-playlist.js";
import { registerAddTracksToPlaylist } from "./add-tracks-to-playlist.js";
import { registerRemoveTracksFromPlaylist } from "./remove-tracks-from-playlist.js";
import { registerGetLibrarySongs } from "./get-library-songs.js";
import { registerGetRecentlyPlayed } from "./get-recently-played.js";
import { registerGetTopItems } from "./get-top-items.js";
import { registerGetNowPlaying } from "./get-now-playing.js";
import { registerControlPlayback } from "./control-playback.js";

export function registerAllTools(server: McpServer, client: SpotifyClient): void {
  registerSearchMusic(server, client);
  registerGetUserPlaylists(server, client);
  registerGetPlaylistTracks(server, client);
  registerCreatePlaylist(server, client);
  registerAddTracksToPlaylist(server, client);
  registerRemoveTracksFromPlaylist(server, client);
  registerGetLibrarySongs(server, client);
  registerGetRecentlyPlayed(server, client);
  registerGetTopItems(server, client);
  registerGetNowPlaying(server, client);
  registerControlPlayback(server, client);
}
