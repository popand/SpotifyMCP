import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";

interface RemoveTracksResponse {
  snapshot_id: string;
}

export function registerRemoveTracksFromPlaylist(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "remove_tracks_from_playlist",
    "Remove one or more tracks from a Spotify playlist",
    {
      playlist_id: z.string().describe("Spotify playlist ID"),
      track_uris: z
        .array(z.string())
        .describe("Array of Spotify track URIs to remove (e.g., ['spotify:track:4iV5W9...'])"),
    },
    async ({ playlist_id, track_uris }) => {
      try {
        const result = await client.request<RemoveTracksResponse>(
          `/v1/playlists/${playlist_id}/tracks`,
          {
            method: "DELETE",
            body: {
              tracks: track_uris.map((uri) => ({ uri })),
            },
          }
        );

        client.cache.invalidatePattern(new RegExp(`/v1/playlists/${playlist_id}`));

        const text =
          `## Tracks Removed from Playlist\n\n` +
          `Removed **${track_uris.length}** track(s) from playlist \`${playlist_id}\`\n` +
          `Snapshot ID: \`${result.snapshot_id}\`\n\n` +
          `Track URIs removed:\n` +
          track_uris.map((uri) => `- \`${uri}\``).join("\n");

        return { content: [{ type: "text" as const, text }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
