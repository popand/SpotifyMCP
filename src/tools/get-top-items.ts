import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";
import type {
  SpotifyPagingObject,
  SpotifyTrack,
  SpotifyArtist,
} from "../types/spotify.js";

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function registerGetTopItems(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "get_top_items",
    "Get the current user's top artists or tracks based on listening history",
    {
      type: z
        .enum(["artists", "tracks"])
        .describe("Type of top items to retrieve"),
      time_range: z
        .enum(["short_term", "medium_term", "long_term"])
        .optional()
        .default("medium_term")
        .describe("Time range: short_term (~4 weeks), medium_term (~6 months), long_term (years)"),
      limit: z
        .number()
        .min(1)
        .max(50)
        .optional()
        .default(20)
        .describe("Number of items to return (1-50)"),
      offset: z
        .number()
        .min(0)
        .optional()
        .default(0)
        .describe("Offset for pagination"),
    },
    async ({ type, time_range, limit, offset }) => {
      try {
        const rangeLabel =
          time_range === "short_term"
            ? "Last 4 Weeks"
            : time_range === "medium_term"
              ? "Last 6 Months"
              : "All Time";

        if (type === "tracks") {
          const data = await client.request<SpotifyPagingObject<SpotifyTrack>>(
            "/v1/me/top/tracks",
            {
              params: { time_range, limit, offset },
              cacheTtlMs: 10 * 60 * 1000,
            }
          );

          if (!data.items.length) {
            return { content: [{ type: "text" as const, text: "No top tracks found for this time range." }] };
          }

          const lines = [`## Your Top Tracks (${rangeLabel})\n`];

          for (let i = 0; i < data.items.length; i++) {
            const track = data.items[i];
            const artists = track.artists.map((a) => a.name).join(", ");
            lines.push(
              `${offset + i + 1}. **${track.name}** by ${artists}\n` +
                `   Album: ${track.album.name} · ${formatDuration(track.duration_ms)} · Popularity: ${track.popularity}\n` +
                `   URI: \`${track.uri}\``
            );
          }

          lines.push(
            `\n*Showing ${data.items.length} of ${data.total} top tracks (offset: ${offset})*`
          );

          return { content: [{ type: "text" as const, text: lines.join("\n") }] };
        } else {
          const data = await client.request<SpotifyPagingObject<SpotifyArtist>>(
            "/v1/me/top/artists",
            {
              params: { time_range, limit, offset },
              cacheTtlMs: 10 * 60 * 1000,
            }
          );

          if (!data.items.length) {
            return { content: [{ type: "text" as const, text: "No top artists found for this time range." }] };
          }

          const lines = [`## Your Top Artists (${rangeLabel})\n`];

          for (let i = 0; i < data.items.length; i++) {
            const artist = data.items[i];
            const genres =
              artist.genres.length > 0 ? artist.genres.slice(0, 3).join(", ") : "N/A";
            lines.push(
              `${offset + i + 1}. **${artist.name}**\n` +
                `   Genres: ${genres} · Popularity: ${artist.popularity} · Followers: ${artist.followers.total.toLocaleString()}\n` +
                `   URI: \`${artist.uri}\``
            );
          }

          lines.push(
            `\n*Showing ${data.items.length} of ${data.total} top artists (offset: ${offset})*`
          );

          return { content: [{ type: "text" as const, text: lines.join("\n") }] };
        }
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
