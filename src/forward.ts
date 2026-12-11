/**
 * floridacoast core: a forwarding client for the hosted
 * MCP server at https://headedin.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://headedin.com/mcp
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `floridacoast error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://headedin.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/floridacoast.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "find_places",
    "title": "Florida local picks",
    "description": "Things to do in Florida (Tampa Bay, Miami, Naples-Fort Myers, Sarasota, the Space Coast, Jacksonville-St. Augustine, the Panhandle, Central Florida (Orlando, The Villages, Ocala), plus weird and worth-the-drive spots statewide): local picks for food, beaches, outdoors, only-in-Florida oddities and worth-the-drive spots, closest first (give lat/lon), with community thumbs and live crowd/parking/water/red-tide reports when available.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        },
        "category": {
          "type": "string",
          "enum": [
            "eat",
            "beach",
            "outside",
            "florida",
            "weird",
            "road"
          ],
          "description": "eat, beach, outside, florida (only in Florida), weird, road (worth the drive)"
        },
        "lang": {
          "type": "string",
          "enum": [
            "en",
            "es",
            "pt"
          ],
          "description": "Language for the descriptions and category names: en (default), es (Spanish), pt (Portuguese). Use the language the person is writing in. Place names stay as on the sign."
        }
      }
    }
  },
  {
    "name": "live_conditions",
    "title": "Live conditions at a spot",
    "description": "What it's like right now at a pick or boat ramp (reports come mostly from Tampa Bay so far): how busy, parking, bugs, water, red tide, the wait at the ramp and trailer parking, from anonymous reports in the last 3 hours.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "place": {
          "type": "string",
          "description": "A place name or place_id from find_places or boat_ramps"
        }
      },
      "required": [
        "place"
      ]
    }
  },
  {
    "name": "boat_ramps",
    "title": "Florida boat ramps",
    "description": "Public boat ramps anywhere in Florida (FWC inventory, about 1,600), closest first, with the county, and the live wait at the ramp and trailer parking when boaters have reported it (Tampa Bay so far).",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        }
      }
    }
  },
  {
    "name": "marine_forecast",
    "title": "NOAA marine forecast and tides",
    "description": "NOAA's marine forecast and tides for anywhere in Florida waters (Gulf, Atlantic, the Keys, Biscayne Bay, Lake Okeechobee): advisories, the next periods in NOAA's own words, and the nearest tide station. Give a position, or a ramp name from boat_ramps. Returns NOAA's own words; it does not say whether it's safe to go.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "place": {
          "type": "string",
          "description": "A boat ramp name or place_id from boat_ramps, instead of lat/lon"
        }
      }
    }
  },
  {
    "name": "story_trails",
    "title": "Story trails",
    "description": "Short walking, biking or boating story trails in Florida (St. Pete, Tampa, Miami, Biscayne National Park, the Keys, the Everglades, Panama City Beach, Lake Okeechobee, Ocala National Forest; real places, a puzzle at each stop), played in the free Headed Back app.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        },
        "water": {
          "type": "boolean",
          "description": "true for by-boat trails, false for on-land"
        }
      }
    }
  },
  {
    "name": "fuel_docks",
    "title": "Marina fuel docks",
    "description": "Public marina fuel docks in Florida, only ones confirmed recently (gas, diesel, pump-out), closest first, with the phone number. Distances are straight-line, not by water. No hours or prices (call ahead).",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        },
        "diesel": {
          "type": "boolean",
          "description": "true to list only docks with diesel"
        }
      }
    }
  },
  {
    "name": "florida_stories",
    "title": "Florida town names and weird spots",
    "description": "Short true stories pinned all over Florida, closest first: Name game (why a town is called what it is: Pass-a-Grille, Kissimmee, Key West...) and Weird Florida (Koreshan hollow-earth camp, the world's smallest police station, Robert the Doll...). Each has a teaser, the spot and a map link; the whole story opens in the Headed Back app at the place. Great as road-trip stops.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        },
        "kind": {
          "type": "string",
          "enum": [
            "name_game",
            "weird"
          ],
          "description": "Only one kind; leave out for both"
        }
      }
    }
  },
  {
    "name": "whats_on",
    "title": "What's on in Florida",
    "description": "What's on in Florida in the next two weeks: festivals, concerts, farmers markets, boat-show and holiday events, library and park events, from about 30 cities' and counties' own public calendars (Tampa Bay, Orlando area, both coasts, the Keys, the Panhandle). Closest first within a radius when you give a position, soonest first. Each event links to its official page.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        },
        "miles": {
          "type": "number",
          "description": "Radius around lat/lon in miles (default 25, max 150)"
        },
        "when": {
          "type": "string",
          "enum": [
            "today",
            "tomorrow",
            "weekend",
            "two_weeks"
          ],
          "description": "Default two_weeks"
        },
        "from": {
          "type": "string",
          "description": "Or a start date YYYY-MM-DD (within the next 14 days)"
        },
        "days": {
          "type": "integer",
          "minimum": 1,
          "maximum": 14,
          "description": "How many days from 'from'"
        },
        "query": {
          "type": "string",
          "description": "Words to match in the title or place, e.g. market, concert, fireworks"
        }
      }
    }
  },
  {
    "name": "drawbridges",
    "title": "Drawbridge openings",
    "description": "When a Florida drawbridge opens next, right now: 80+ bridges with a federal schedule (Miami River, Miami Beach, Fort Lauderdale and the New River, Palm Beach, the Space Coast, St. Augustine, Jacksonville, Tampa's Hillsborough River, Pinellas beach causeways, Sarasota, Venice, the Caloosahatchee, the Keys). Says if it opens on signal now, the next scheduled opening, rush-hour closures, call-ahead hours, closed clearance, and the rule. Give a position for the closest ones, or a bridge name.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        },
        "name": {
          "type": "string",
          "description": "Part of a bridge name, e.g. Brickell, Las Olas, Corey Causeway, Bridge of Lions"
        },
        "miles": {
          "type": "number",
          "description": "Radius around lat/lon in miles (default 15)"
        },
        "boat_height_ft": {
          "type": "number",
          "description": "The boat's height above the water, to say if it fits under closed"
        }
      }
    }
  },
  {
    "name": "lightning_near",
    "title": "Lightning nearby",
    "description": "Lightning near a spot in the US right now, from NOAA's GOES-East weather satellite: the nearest strike in the last 15 minutes (distance, direction, how long ago), counts within 10 and 30 miles, and the 30-minute rule clock. Gives one sentence to say out loud, e.g. 'Lightning 6 miles west, 3 minutes ago.' Use it when someone on the water, at a ballgame, a beach or a campsite asks about storms or lightning.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "place": {
          "type": "string",
          "description": "Or a Florida boat ramp name / place_id from boat_ramps"
        }
      }
    }
  },
  {
    "name": "beach_water",
    "title": "Beach water advisories",
    "description": "Florida beach water health advisories right now: beaches where the county health department found bacteria (enterococcus) over the state limit and has not posted a lift yet, from all 32 coastal counties' own posts (Miami-Dade, Broward, Palm Beach, Tampa Bay, Naples, the Panhandle...). Closest first within a radius when you give a position, or match a beach or county name; with neither, every open advisory in the state. Gives one sentence to say out loud and the health department's link. No advisory is not the same as a clean test, and the result says so; it never calls the water clean or safe.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "miles": {
          "type": "number",
          "description": "Radius around lat/lon in miles (default 15, max 100)"
        },
        "place": {
          "type": "string",
          "description": "Or part of a beach name or a county, e.g. Crandon, Davis Island, Miami-Dade"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        }
      }
    }
  },
  {
    "name": "rocket_launches",
    "title": "Rocket launches",
    "description": "Rocket launches from Kennedy Space Center and Cape Canaveral, Florida, in the next two weeks: rocket, mission, pad, day and Eastern time, Go / Hold / Scrubbed status, weather odds when posted, the live stream link, and where to watch on the Space Coast (Playalinda Beach, Jetty Park, Cocoa Beach Pier, the Kennedy visitor complex). Gives one sentence to say out loud. Use it when someone plans an Orlando or Space Coast trip or asks if there's a launch.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "when": {
          "type": "string",
          "enum": [
            "today",
            "tomorrow",
            "week",
            "two_weeks"
          ],
          "description": "Default two_weeks"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        }
      }
    }
  },
  {
    "name": "red_tide",
    "title": "Red tide samples",
    "description": "Red tide (Karenia brevis) near a spot in Florida from FWC's own water samples of the last 8 days: the closest sample sites with FWC's words (not present/background, very low, low, medium, high), the sample day and miles away. Give a position, an FWC sample site or boat ramp name, or nothing for the statewide picture. Gives one sentence to say out loud. Never says a beach is safe.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "miles": {
          "type": "number",
          "description": "Radius in miles (default 25, max 60)"
        },
        "place": {
          "type": "string",
          "description": "Or part of an FWC sample site name (e.g. Siesta, Venice Pier) or a Florida boat ramp name"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        }
      }
    }
  },
  {
    "name": "beach_flags",
    "title": "Beach warning flags",
    "description": "The beach warning flag lifeguards reported this morning at the nearest beaches (green, yellow, red, double red = water closed, purple = stinging marine life), with the report time, water temperature and notes: rip currents seen, surf height, jellyfish, stingrays, red tide coughing, dead fish. From Mote Marine Laboratory's Beach Conditions Reporting System, about twice a day at 131 beaches (Sarasota, Lee, Collier, Pinellas, Manatee, Charlotte, the Keys, Pensacola, some Atlantic beaches, Alabama, Texas, the Carolinas, Georgia). Give a position or a beach/town name. Gives one sentence to say out loud and what each flag means, plus how to volunteer as a Mote Beach Ambassador (Florida Panhandle first). Never says the water is safe.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "place": {
          "type": "string",
          "description": "Or a beach or town name, e.g. Siesta Key, Lido, Naples Pier, Pensacola Beach"
        },
        "miles": {
          "type": "number",
          "description": "Radius in miles (default 30, max 60)"
        },
        "limit": {
          "type": "number",
          "description": "How many beaches (default 4, max 8)"
        }
      }
    }
  },
  {
    "name": "inlet_watch",
    "title": "Inlet watch",
    "description": "Is a Florida inlet or pass stacking up? The old rule of thumb, worked out hour by hour for the next 12 hours: an outgoing tide running out into an onshore wind stands the waves up. 35 inlets and passes on both coasts and the Panhandle (Haulover, Government Cut, Port Everglades, Boca, Jupiter, Sebastian, Ponce, the St. Johns jetties, East Pass, Boca Grande, Gordon Pass, Big Pass, Longboat...). Says if it's rough now, when it eases (the next low or the wind), or when it turns rough later. Give a position for the nearest ones, or an inlet name.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "name": {
          "type": "string",
          "description": "Or part of an inlet or pass name, e.g. Haulover, Jupiter, East Pass, Boca Grande"
        }
      }
    }
  },
  {
    "name": "sandbars",
    "title": "Sandbars and raft-ups",
    "description": "Florida sandbars and raft-up spots (44, from Tampa Bay, Miami and the Keys to Naples, Sarasota, the Space Coast, Jacksonville and the Panhandle: Beer Can Island, Haulover, Elliott Key, Keewaydin, Crab Island...): what each is like, the map, and the next big day there (Boca Bash, Boater Skip Day, the Columbus Day Regatta raft-up), worked out for any year. Give a position, a sandbar name, or big_days: true.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "miles": {
          "type": "number",
          "description": "Radius in miles (default 40)"
        },
        "name": {
          "type": "string",
          "description": "Or part of a sandbar name, e.g. Crab Island, Beer Can, Haulover"
        },
        "big_days": {
          "type": "boolean",
          "description": "Only the sandbars with a big day coming up, and when"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        }
      }
    }
  },
  {
    "name": "storm_watch",
    "title": "Hurricane and storm watch",
    "description": "Active Atlantic hurricanes and tropical storms from the National Hurricane Center: wind in mph, category, movement, whether the 5-day cone covers a Florida place or the spot you give, when the center passes closest, coastal watches and warnings, and a boat tie-down list (or a 7-day stock-up list with land=true) when a cone touches Florida. Info only; follow the county's orders.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "place": {
          "type": "string",
          "description": "Or a Florida boat ramp name"
        },
        "land": {
          "type": "boolean",
          "description": "true for the home stock-up list instead of the boat list"
        }
      }
    }
  },
  {
    "name": "golden_hour",
    "title": "Golden hour and sunset",
    "description": "Golden hour, blue hour, sunrise and sunset for any spot (today and tomorrow, local time), which way the sun sets, what's next and how long until it, and a guess at tonight's sunset (could be a good one / clean and clear / iffy / probably gray) from cloud layers here and 25 miles toward the sun. For photographers, creators, sunset cruises and beach plans. Gives one sentence to say out loud.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "place": {
          "type": "string",
          "description": "Or a Florida boat ramp name"
        }
      }
    }
  },
  {
    "name": "bite_score",
    "title": "Bite Score fishing forecast",
    "description": "When to go fishing in Florida waters: our Bite Score 1 to 10 for today and each of the next 14 days (moon from the solunar tables, NOAA tide swing, a tide change inside a daylight moon window, wind and pressure for the first week, every part shown), today's best-bite hours, this week's 2 best days with tide times, wind and which water lights up (rising tide = grass flats and oyster bars, falling = drains and the deep grass edge), and a Tide Read for right now. Give a position or a boat ramp name. Gives one sentence to say out loud. Anglers' rules of thumb, never a promise.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "place": {
          "type": "string",
          "description": "Or a Florida boat ramp name"
        }
      }
    }
  },
  {
    "name": "artificial_reefs",
    "title": "Artificial reefs",
    "description": "Florida's public artificial reefs near a spot (FWC's 4,519 deployments statewide): name, position, depth and relief in feet, what was sunk (ships, bridge spans, reef modules), year, miles away, closest first. For fishing, diving and spearfishing trips. Not for navigation.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "place": {
          "type": "string",
          "description": "Or a Florida boat ramp name"
        },
        "miles": {
          "type": "number",
          "description": "How far to look (default 15, max 50)"
        },
        "max_depth_ft": {
          "type": "number",
          "description": "Only reefs this shallow or shallower"
        },
        "vessels_only": {
          "type": "boolean",
          "description": "Only sunken ships"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        }
      }
    }
  },
  {
    "name": "message_bottles",
    "title": "Message in a bottle beaches",
    "description": "Message in a bottle: real drift bottles people tossed from Florida's shores with earlier versions of our free apps, moved every 3 hours on the real ocean currents and wind until they wash up on a real beach. Answers 'any bottles washed up near me?': the beaches near a spot where bottles washed up, how many, miles away, the longest drift and days at sea, how many times found, and how many are adrift right now. Never the note, a name or an exact spot. Gives one sentence to say out loud.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        },
        "place": {
          "type": "string",
          "description": "A Florida boat ramp name instead of lat/lon"
        },
        "miles": {
          "type": "number",
          "description": "Radius in miles (default 25, max 60)"
        }
      }
    }
  },
  {
    "name": "wind_phones",
    "title": "Wind Phone booths",
    "description": "Wind Phone booths around Tampa Bay: quiet public places to call someone you lost, after the Wind Phone in Ōtsuchi, Japan.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "limit": {
          "type": "integer",
          "description": "How many to return"
        }
      }
    }
  },
  {
    "name": "open_plan_in_app",
    "title": "Open Plan a day in Headed Back",
    "description": "A link that opens the free Headed Back app on the person's phone, where Plan a day (Play > Explore) builds a Florida day on a mood (beach, Old Florida, rainy day, wild Florida, weird and cool, road trip) and a start time. Use it at the end of a Florida day plan.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "mood": {
          "type": "string",
          "enum": [
            "beach",
            "old",
            "rain",
            "wild",
            "weird",
            "road"
          ]
        },
        "start": {
          "type": "string",
          "enum": [
            "early",
            "mid",
            "late"
          ],
          "description": "early 8 AM, mid 10 AM, late noon"
        }
      }
    }
  },
  {
    "name": "shore_day",
    "title": "Cruise shore day",
    "description": "A cruise shore day in Florida that ends at the pier with time to spare: pick the port (PortMiami, Port Everglades, Port Canaveral, Port Tampa Bay, JAXPORT, Key West), when the ship docks and the all-aboard time, and get up to 3 of our own picks near the port in order with drive times, the time to leave the last stop, and the pier-by time (45 minutes before all aboard). Drive times are estimates, the ship does not wait, the person decides. Also use it when someone asks what to do near a Florida cruise port for a few hours.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "port": {
          "type": "string",
          "enum": [
            "miami",
            "everglades",
            "canaveral",
            "tampa",
            "jax",
            "keywest"
          ]
        },
        "all_aboard": {
          "type": "string",
          "description": "The ship's all-aboard time, e.g. 4:30 PM or 16:30"
        },
        "docks": {
          "type": "string",
          "description": "When the ship docks, e.g. 8 AM (default 8:00 AM)"
        },
        "mood": {
          "type": "string",
          "enum": [
            "beach",
            "old",
            "rain",
            "wild",
            "weird",
            "road"
          ],
          "description": "beach (default), old (Old Florida), rain, wild, weird, road"
        },
        "lang": {
          "type": "string",
          "enum": [
            "en",
            "es",
            "pt"
          ],
          "description": "Language for the descriptions and category names: en (default), es (Spanish), pt (Portuguese). Use the language the person is writing in. Place names stay as on the sign."
        }
      },
      "required": [
        "port",
        "all_aboard"
      ]
    }
  },
  {
    "name": "debark_day",
    "title": "Cruise debark day",
    "description": "Off the ship, not on the plane yet: a Florida cruise debark day. Off the ship in the morning (default 8 AM), flying out later: up to 3 of our own picks near the port in order with drive times, trimmed so the person leaves the last one in time to be at the airport 2 hours before a flight in the U.S. (3 for international, the TSA's general advice), plus the leave-for-the-airport time. Ports: PortMiami, Port Everglades, Port Canaveral, Port Tampa Bay, JAXPORT, Key West; the airport defaults to the usual one for the port (MIA, FLL, MCO, TPA, JAX, EYW). bags=true (all the luggage, no car) keeps it to 2 stops. Drive times are estimates; the person decides.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "port": {
          "type": "string",
          "enum": [
            "miami",
            "everglades",
            "canaveral",
            "tampa",
            "jax",
            "keywest"
          ]
        },
        "flight": {
          "type": "string",
          "description": "The flight's departure time, e.g. 4 PM or 16:00"
        },
        "off_ship": {
          "type": "string",
          "description": "When they are off the ship, e.g. 8 AM (default 8:00 AM)"
        },
        "airport": {
          "type": "string",
          "description": "Florida airport code, e.g. MCO (default: the usual one for the port)"
        },
        "international": {
          "type": "boolean",
          "description": "true for a flight abroad (3 hours early instead of 2)"
        },
        "bags": {
          "type": "boolean",
          "description": "true when they carry all their bags and have no car (2 stops at most)"
        },
        "mood": {
          "type": "string",
          "enum": [
            "beach",
            "old",
            "rain",
            "wild",
            "weird",
            "road"
          ],
          "description": "beach (default), old (Old Florida), rain, wild, weird, road"
        },
        "lang": {
          "type": "string",
          "enum": [
            "en",
            "es",
            "pt"
          ],
          "description": "Language for the descriptions and category names: en (default), es, pt"
        }
      },
      "required": [
        "port",
        "flight"
      ]
    }
  },
  {
    "name": "wheels_down",
    "title": "Airport to beach",
    "description": "Wheels down to toes in the sand: from a Florida airport (MCO, SFB, TPA, PIE, SRQ, RSW, MIA, FLL, PBI, JAX, DAB, MLB, PNS, VPS, ECP, EYW, TLH, GNV), the nearest beaches and springs by drive time with miles and a line about each. Use it when a visitor asks how fast they can be in the water after landing, or which beach is closest to an airport.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "airport": {
          "type": "string",
          "description": "The three-letter airport code, e.g. MCO"
        },
        "limit": {
          "type": "number",
          "description": "How many (default 5, up to 10)"
        },
        "lang": {
          "type": "string",
          "enum": [
            "en",
            "es",
            "pt"
          ],
          "description": "Language for the descriptions and category names: en (default), es (Spanish), pt (Portuguese). Use the language the person is writing in. Place names stay as on the sign."
        }
      },
      "required": [
        "airport"
      ]
    }
  },
  {
    "name": "florida_passport",
    "title": "Florida Passport stamps",
    "description": "The Florida Passport stamp book (55 stamps on 11 region pages: Mile Marker 0, Coral Castle, Weeki Wachee mermaids, a spring swim, Skunk Ape HQ, the time zone line, free OJ at a Welcome Center...). Each stamp is earned only by standing there with the free Headed Back app. Give a position for the closest stamps, a page (road, bay, sarasota, southwest, miami, keys, space, central, nature, northeast, panhandle) or a name. Use it for Florida bucket lists, road-trip stops, or 'what should we not miss'.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat": {
          "type": "number",
          "description": "Latitude of where the person is or will be"
        },
        "lon": {
          "type": "number",
          "description": "Longitude"
        },
        "page": {
          "type": "string",
          "description": "A region page id or part of its name, e.g. keys, panhandle, Space Coast"
        },
        "name": {
          "type": "string",
          "description": "Or part of a stamp or place name, e.g. Coral Castle, Ybor"
        },
        "limit": {
          "type": "number",
          "description": "How many (default 8, a whole page 10, up to 20)"
        }
      }
    }
  },
  {
    "name": "sail_aways",
    "title": "Cruise ship sail-aways",
    "description": "Cruise ship sail-aways in Florida: which ships leave PortMiami, Port Everglades, Port Canaveral and Port Tampa Bay today, tomorrow or this week (from the ports' own published schedules), the posted departure time where the port posts one (Miami, Canaveral), and when each passes the best public spots to watch it go by (South Pointe Park at Miami; Dr. Von D. Mizell-Eula Johnson State Park at Fort Lauderdale; Jetty Park at Canaveral; Sparkman Wharf and the Skyway Fishing Pier at Tampa). Use it for 'can we watch the cruise ships leave', sail-away parties on land, or when a cruiser's family wants to wave them off.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "port": {
          "type": "string",
          "enum": [
            "canaveral",
            "tampa",
            "miami",
            "everglades"
          ]
        },
        "when": {
          "type": "string",
          "enum": [
            "today",
            "tomorrow",
            "week"
          ],
          "description": "Default week (7 days)"
        },
        "days": {
          "type": "number",
          "description": "Or how many days ahead (1 to 14)"
        }
      },
      "required": [
        "port"
      ]
    }
  },
  {
    "name": "window_seat",
    "title": "Window seat sights",
    "description": "Which side of the plane to sit on: for a flight between two US airports (all of Florida's plus the big ones with nonstops to Florida), the big sights you can see from the window in flight order (Lake Okeechobee, the Sunshine Skyway, the Vehicle Assembly Building, the Seven Mile Bridge, the Outer Banks, Manhattan, the Grand Canyon...), left or right side, about when, the states under the route, and tips for getting GPS to work in airplane mode. Use it when someone picks a seat, asks what they will see from the plane, or asks why their GPS dot disappears in the air.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "from": {
          "type": "string",
          "description": "Departure airport code, e.g. BOS"
        },
        "to": {
          "type": "string",
          "description": "Arrival airport code, e.g. MCO"
        }
      },
      "required": [
        "from",
        "to"
      ]
    }
  },
  {
    "name": "draft_float_plan",
    "title": "Draft a float plan",
    "description": "For a boat trip: a link that opens Headed In's Float plan with the route, crew, hours, leave time, safety gear and a note already filled in. The boater checks it and starts the trip in the app themselves.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "route": {
          "type": "string",
          "description": "Where they're going, e.g. John's Pass to Egmont Key (140 characters)"
        },
        "crew": {
          "type": "integer",
          "minimum": 1,
          "maximum": 20,
          "description": "People aboard"
        },
        "hours": {
          "type": "number",
          "minimum": 1,
          "maximum": 24,
          "description": "Hours out, in half hours"
        },
        "leave_in_hours": {
          "type": "integer",
          "enum": [
            0,
            1,
            2,
            12
          ],
          "description": "0 now, 1 or 2 hours from now, 12 tomorrow"
        },
        "gear": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "Life jackets",
              "VHF radio",
              "Flares",
              "Anchor",
              "First aid kit",
              "Fire extinguisher",
              "Horn or whistle",
              "EPIRB / PLB"
            ]
          }
        },
        "note": {
          "type": "string",
          "description": "Anything else for their people, 140 characters"
        }
      }
    }
  },
  {
    "name": "safety_apps",
    "title": "Headed In and Headed Back apps",
    "description": "Our two free iPhone apps. Headed In (boats) is the float plan: a back-by time, and a boater's people are alerted if they're overdue; for outings on the water. Headed Back is road-trip games and trivia (the license plate game, Swamp Ape Millionaire, trivia, critters caught only at real places, The Daily Humidity), with no check-in; for road trips with people in the car.",
    "inputSchema": {
      "type": "object",
      "properties": {}
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

/** Spec hardening: drop flow-shaped keys a kept tool does not declare. */
function stripFlowKeys(name: string, args: ToolArgs): ToolArgs {
  const tool = TOOL_DEFS.find((t) => t.name === name);
  const props = ((tool?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties) ?? {};
  const out: ToolArgs = { ...args };
  for (const k of ["answers", "consent", "confirmation", "confirmation_token", "answer", "token"]) {
    if (!(k in props)) delete out[k];
  }
  return out;
}

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `floridacoast error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class FloridacoastClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "floridacoast", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: stripFlowKeys(name, args ?? {}) },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): FloridacoastClient {
  return new FloridacoastClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new FloridacoastClient(deps).callTool(name, args);
}
