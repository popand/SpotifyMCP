import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";

interface AddTracksResponse {
  snapshot_id: string;
}

export function registerAddTracksToPlaylist(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "add_tracks_to_playlist",
    "Add one or more tracks to a Spotify playlist",
    {
      playlist_id: z.string().describe("Spotify playlist ID"),
      track_uris: z
        .array(z.string())
        .describe("Array of Spotify track URIs (e.g., ['spotify:track:4iV5W9...'])"),
      position: z
        .number()
        .min(0)
        .optional()
        .describe("Position to insert tracks (0-based). Omit to append at end."),
    },
    async ({ playlist_id, track_uris, position }) => {
      try {
        const body: Record<string, unknown> = { uris: track_uris };
        if (position !== undefined) {
          body.position = position;
        }

        const result = await client.request<AddTracksResponse>(
          `/v1/playlists/${playlist_id}/tracks`,
          {
            method: "POST",
            body,
          }
        );

        client.cache.invalidatePattern(new RegExp(`/v1/playlists/${playlist_id}`));

        const text =
          `## Tracks Added to Playlist\n\n` +
          `Added **${track_uris.length}** track(s) to playlist \`${playlist_id}\`\n` +
          (position !== undefined ? `Inserted at position: ${position}\n` : "") +
          `Snapshot ID: \`${result.snapshot_id}\`\n\n` +
          `Track URIs added:\n` +
          track_uris.map((uri) => `- \`${uri}\``).join("\n");

        return { content: [{ type: "text" as const, text }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
