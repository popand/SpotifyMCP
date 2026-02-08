import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";
import type {
  SpotifyPagingObject,
  SpotifyPlaylistTrack,
} from "../types/spotify.js";

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function registerGetPlaylistTracks(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "get_playlist_tracks",
    "Get tracks in a Spotify playlist",
    {
      playlist_id: z.string().describe("Spotify playlist ID"),
      limit: z
        .number()
        .min(1)
        .max(50)
        .optional()
        .default(20)
        .describe("Number of tracks to return (1-50)"),
      offset: z
        .number()
        .min(0)
        .optional()
        .default(0)
        .describe("Offset for pagination"),
    },
    async ({ playlist_id, limit, offset }) => {
      try {
        const data = await client.request<SpotifyPagingObject<SpotifyPlaylistTrack>>(
          `/v1/playlists/${playlist_id}/tracks`,
          {
            params: {
              limit,
              offset,
              fields:
                "items(added_at,added_by(id),track(id,name,uri,duration_ms,artists(name),album(name))),total,limit,offset,next",
            },
            cacheTtlMs: 2 * 60 * 1000,
          }
        );

        if (!data.items.length) {
          return { content: [{ type: "text" as const, text: "This playlist has no tracks." }] };
        }

        const lines = ["## Playlist Tracks\n"];

        for (let i = 0; i < data.items.length; i++) {
          const item = data.items[i];
          const track = item.track;
          if (!track) continue;
          const artists = track.artists.map((a) => a.name).join(", ");
          lines.push(
            `${offset + i + 1}. **${track.name}** by ${artists}\n` +
              `   Album: ${track.album.name} · ${formatDuration(track.duration_ms)}\n` +
              `   URI: \`${track.uri}\``
          );
        }

        lines.push(
          `\n*Showing ${data.items.length} of ${data.total} tracks (offset: ${offset})*`
        );

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
