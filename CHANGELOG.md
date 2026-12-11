# Changelog

## 0.1.0 (2026-12-10)

- First release: a forwarding client for the hosted com.headedin/florida MCP server (v1.1.1). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `find_places`, `live_conditions`, `boat_ramps`, `marine_forecast`, `story_trails`, `fuel_docks`, `florida_stories`, `whats_on`, `drawbridges`, `lightning_near`, `beach_water`, `rocket_launches`, `red_tide`, `beach_flags`, `inlet_watch`, `sandbars`, `storm_watch`, `golden_hour`, `bite_score`, `artificial_reefs`, `message_bottles`, `wind_phones`, `open_plan_in_app`, `shore_day`, `debark_day`, `wheels_down`, `florida_passport`, `sail_aways`, `window_seat`, `draft_float_plan`, `safety_apps` — the kept captured surface, 31 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `floridacoast error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
