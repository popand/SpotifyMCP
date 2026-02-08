import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";
import type { SpotifyPlaylistSimplified } from "../types/spotify.js";

export function registerCreatePlaylist(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "create_playlist",
    "Create a new Spotify playlist for the current user",
    {
      name: z.string().describe("Name for the new playlist"),
      description: z.string().optional().default("").describe("Playlist description"),
      public: z
        .boolean()
        .optional()
        .default(false)
        .describe("Whether the playlist should be public"),
    },
    async ({ name, description, public: isPublic }) => {
      try {
        const playlist = await client.request<SpotifyPlaylistSimplified>(
          "/v1/me/playlists",
          {
            method: "POST",
            body: {
              name,
              description,
              public: isPublic,
            },
          }
        );

        client.cache.invalidatePattern(/\/v1\/me\/playlists/);

        const text =
          `## Playlist Created\n\n` +
          `**${playlist.name}**\n` +
          `Description: ${description || "(none)"}\n` +
          `Visibility: ${isPublic ? "Public" : "Private"}\n` +
          `URI: \`${playlist.uri}\`\n` +
          `ID: \`${playlist.id}\`\n\n` +
          `*Use the \`add_tracks_to_playlist\` tool with this playlist ID to add tracks.*`;

        return { content: [{ type: "text" as const, text }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
