import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";
import type { SpotifyPlaybackState } from "../types/spotify.js";

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function registerGetNowPlaying(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "get_now_playing",
    "Get the user's current playback state including the currently playing track",
    {},
    async () => {
      try {
        const data = await client.request<SpotifyPlaybackState | undefined>(
          "/v1/me/player",
          {
            // No cache — real-time data
          }
        );

        if (!data) {
          return {
            content: [
              {
                type: "text" as const,
                text: "No active playback session. Start playing something on Spotify first.",
              },
            ],
          };
        }

        const lines = ["## Now Playing\n"];

        if (data.item) {
          const track = data.item;
          const artists = track.artists.map((a) => a.name).join(", ");
          const progress = data.progress_ms ? formatDuration(data.progress_ms) : "0:00";
          const duration = formatDuration(track.duration_ms);

          lines.push(
            `**${track.name}** by ${artists}\n` +
              `Album: ${track.album.name}\n` +
              `Progress: ${progress} / ${duration}\n` +
              `Status: ${data.is_playing ? "▶️ Playing" : "⏸️ Paused"}\n` +
              `URI: \`${track.uri}\``
          );
        } else {
          lines.push(`*${data.currently_playing_type || "Unknown"} content playing*`);
          lines.push(`Status: ${data.is_playing ? "▶️ Playing" : "⏸️ Paused"}`);
        }

        lines.push(
          `\n**Device:** ${data.device.name} (${data.device.type})` +
            (data.device.volume_percent !== null ? ` · Volume: ${data.device.volume_percent}%` : "")
        );

        lines.push(
          `**Shuffle:** ${data.shuffle_state ? "On" : "Off"} · **Repeat:** ${data.repeat_state}`
        );

        if (data.context) {
          lines.push(`**Context:** ${data.context.type} · \`${data.context.uri}\``);
        }

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
