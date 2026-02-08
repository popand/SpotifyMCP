import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";

export function registerControlPlayback(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "control_playback",
    "Control Spotify playback (play, pause, next, previous, shuffle, repeat, volume). Requires Spotify Premium.",
    {
      action: z
        .enum(["play", "pause", "next", "previous", "shuffle", "repeat", "volume"])
        .describe("Playback action to perform"),
      device_id: z
        .string()
        .optional()
        .describe("Target device ID. If not provided, uses the active device."),
      // play-specific params
      context_uri: z
        .string()
        .optional()
        .describe("Spotify URI of context to play (album, artist, playlist). For 'play' action only."),
      track_uris: z
        .array(z.string())
        .optional()
        .describe("Array of Spotify track URIs to play. For 'play' action only. Cannot be used with context_uri."),
      offset_position: z
        .number()
        .optional()
        .describe("Position in context to start playing from (0-based). For 'play' action with context_uri."),
      // shuffle param
      shuffle_state: z
        .boolean()
        .optional()
        .describe("Shuffle state (true/false). Required for 'shuffle' action."),
      // repeat param
      repeat_state: z
        .enum(["off", "track", "context"])
        .optional()
        .describe("Repeat mode. Required for 'repeat' action."),
      // volume param
      volume_percent: z
        .number()
        .min(0)
        .max(100)
        .optional()
        .describe("Volume level (0-100). Required for 'volume' action."),
    },
    async ({
      action,
      device_id,
      context_uri,
      track_uris,
      offset_position,
      shuffle_state,
      repeat_state,
      volume_percent,
    }) => {
      try {
        const params: Record<string, string | number | undefined> = {};
        if (device_id) params.device_id = device_id;

        let confirmationMsg: string;

        switch (action) {
          case "play": {
            if (context_uri && track_uris?.length) {
              return formatError(
                new Error("Cannot use both context_uri and track_uris together. Use one or the other.")
              );
            }

            const body: Record<string, unknown> = {};
            if (context_uri) {
              body.context_uri = context_uri;
              if (offset_position !== undefined) {
                body.offset = { position: offset_position };
              }
            } else if (track_uris?.length) {
              body.uris = track_uris;
            }

            await client.request("/v1/me/player/play", {
              method: "PUT",
              params,
              body: Object.keys(body).length > 0 ? body : undefined,
            });
            confirmationMsg = context_uri
              ? `▶️ Playing context: \`${context_uri}\``
              : track_uris?.length
                ? `▶️ Playing ${track_uris.length} track(s)`
                : "▶️ Resumed playback";
            break;
          }

          case "pause":
            await client.request("/v1/me/player/pause", {
              method: "PUT",
              params,
            });
            confirmationMsg = "⏸️ Playback paused";
            break;

          case "next":
            await client.request("/v1/me/player/next", {
              method: "POST",
              params,
            });
            confirmationMsg = "⏭️ Skipped to next track";
            break;

          case "previous":
            await client.request("/v1/me/player/previous", {
              method: "POST",
              params,
            });
            confirmationMsg = "⏮️ Skipped to previous track";
            break;

          case "shuffle":
            if (shuffle_state === undefined) {
              return formatError(
                new Error("shuffle_state (true/false) is required for the 'shuffle' action")
              );
            }
            params.state = shuffle_state ? "true" : "false";
            await client.request("/v1/me/player/shuffle", {
              method: "PUT",
              params,
            });
            confirmationMsg = `🔀 Shuffle ${shuffle_state ? "enabled" : "disabled"}`;
            break;

          case "repeat":
            if (!repeat_state) {
              return formatError(
                new Error("repeat_state ('off', 'track', or 'context') is required for the 'repeat' action")
              );
            }
            params.state = repeat_state;
            await client.request("/v1/me/player/repeat", {
              method: "PUT",
              params,
            });
            confirmationMsg = `🔁 Repeat mode set to: ${repeat_state}`;
            break;

          case "volume":
            if (volume_percent === undefined) {
              return formatError(
                new Error("volume_percent (0-100) is required for the 'volume' action")
              );
            }
            params.volume_percent = volume_percent;
            await client.request("/v1/me/player/volume", {
              method: "PUT",
              params,
            });
            confirmationMsg = `🔊 Volume set to ${volume_percent}%`;
            break;

          default:
            return formatError(new Error(`Unknown action: ${action}`));
        }

        // Invalidate now-playing cache after any playback control
        client.cache.invalidatePattern(/\/v1\/me\/player/);

        return { content: [{ type: "text" as const, text: confirmationMsg }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
