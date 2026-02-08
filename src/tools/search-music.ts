import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";
import type {
  SpotifySearchResult,
  SpotifyTrack,
  SpotifyArtist,
  SpotifyAlbumSimplified,
  SpotifyPlaylistSimplified,
} from "../types/spotify.js";

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function formatTrack(track: SpotifyTrack, index: number): string {
  const artists = track.artists.map((a) => a.name).join(", ");
  return (
    `${index}. **${track.name}** by ${artists}\n` +
    `   Album: ${track.album.name} · ${formatDuration(track.duration_ms)} · Popularity: ${track.popularity}\n` +
    `   URI: \`${track.uri}\``
  );
}

function formatArtist(artist: SpotifyArtist, index: number): string {
  const genres = artist.genres.length > 0 ? artist.genres.slice(0, 3).join(", ") : "N/A";
  return (
    `${index}. **${artist.name}**\n` +
    `   Genres: ${genres} · Popularity: ${artist.popularity} · Followers: ${artist.followers.total.toLocaleString()}\n` +
    `   URI: \`${artist.uri}\``
  );
}

function formatAlbum(album: SpotifyAlbumSimplified, index: number): string {
  const artists = album.artists.map((a) => a.name).join(", ");
  return (
    `${index}. **${album.name}** by ${artists}\n` +
    `   ${album.album_type} · ${album.release_date} · ${album.total_tracks} tracks\n` +
    `   URI: \`${album.uri}\``
  );
}

function formatPlaylist(playlist: SpotifyPlaylistSimplified, index: number): string {
  const owner = playlist.owner.display_name || playlist.owner.id;
  return (
    `${index}. **${playlist.name}** by ${owner}\n` +
    `   ${playlist.tracks.total} tracks · ${playlist.public ? "Public" : "Private"}\n` +
    `   URI: \`${playlist.uri}\``
  );
}

export function registerSearchMusic(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "search_music",
    "Search Spotify for tracks, artists, albums, or playlists",
    {
      query: z.string().describe("Search query"),
      type: z
        .enum(["track", "artist", "album", "playlist"])
        .optional()
        .default("track")
        .describe("Type of content to search for"),
      limit: z
        .number()
        .min(1)
        .max(50)
        .optional()
        .default(10)
        .describe("Number of results (1-50)"),
    },
    async ({ query, type, limit }) => {
      try {
        const data = await client.request<SpotifySearchResult>("/v1/search", {
          params: {
            q: query,
            type,
            limit,
          },
          cacheTtlMs: 5 * 60 * 1000,
        });

        const parts: string[] = [`## Search Results for "${query}" (${type}s)\n`];

        if (type === "track" && data.tracks?.items.length) {
          parts.push(
            data.tracks.items.map((t, i) => formatTrack(t, i + 1)).join("\n\n")
          );
          parts.push(`\n*Showing ${data.tracks.items.length} of ${data.tracks.total} results*`);
        } else if (type === "artist" && data.artists?.items.length) {
          parts.push(
            data.artists.items.map((a, i) => formatArtist(a, i + 1)).join("\n\n")
          );
          parts.push(`\n*Showing ${data.artists.items.length} of ${data.artists.total} results*`);
        } else if (type === "album" && data.albums?.items.length) {
          parts.push(
            data.albums.items.map((a, i) => formatAlbum(a, i + 1)).join("\n\n")
          );
          parts.push(`\n*Showing ${data.albums.items.length} of ${data.albums.total} results*`);
        } else if (type === "playlist" && data.playlists?.items.length) {
          parts.push(
            data.playlists.items.map((p, i) => formatPlaylist(p, i + 1)).join("\n\n")
          );
          parts.push(`\n*Showing ${data.playlists.items.length} of ${data.playlists.total} results*`);
        } else {
          parts.push("No results found.");
        }

        return { content: [{ type: "text" as const, text: parts.join("\n") }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
