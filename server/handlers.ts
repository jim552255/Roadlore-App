import { GoogleGenAI } from "@google/genai";

export interface ApiRequest {
  method?: string;
  query?: Record<string, unknown>;
  body?: unknown;
  on?: (event: string, listener: (...args: unknown[]) => void) => unknown;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => unknown;
  setHeader?: (name: string, value: string | string[]) => unknown;
}

type GroundedSource = {
  name: string;
  url: string;
};

type NarrationTopic = "Buildings" | "Land & Nature" | "History" | "Local Landmark";

const ALLOWED_VOICES = new Set(["Kore", "Charon", "Puck", "Fenrir", "Zephyr"]);

let sharedAi: GoogleGenAI | null = null;
let sharedAudioAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!sharedAi) {
    sharedAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return sharedAi;
}

// Speech generation (gemini-3.8-flash-lite-tts) requires v1beta.
function getAudioAiClient(): GoogleGenAI {
  if (!sharedAudioAi) {
    sharedAudioAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return sharedAudioAi;
}

function getQueryParam(req: ApiRequest, key: string): string {
  const value = req.query?.[key];
  if (Array.isArray(value)) {
    const first = value[0];
    return typeof first === "string" ? first : "";
  }
  return typeof value === "string" ? value : "";
}

async function parseJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === "string") {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString("utf8"));
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof req.on === "function") {
    const raw = await new Promise<string>((resolve) => {
      const chunks: Buffer[] = [];
      req.on?.("data", (chunk: unknown) => {
        if (Buffer.isBuffer(chunk)) chunks.push(chunk);
        else if (typeof chunk === "string") chunks.push(Buffer.from(chunk));
      });
      req.on?.("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      req.on?.("error", () => resolve(""));
    });
    if (!raw.trim()) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return {};
}

function extractErrorDetails(err: unknown): { status: number; message: string } {
  if (err && typeof err === "object") {
    const record = err as Record<string, unknown>;
    const rawStatus =
      typeof record.status === "number"
        ? record.status
        : typeof record.code === "number"
          ? record.code
          : 500;
    const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
    const message =
      typeof record.message === "string" && record.message.trim().length > 0
        ? record.message.trim()
        : "Upstream service error.";
    return { status, message };
  }
  return { status: 500, message: String(err || "Unexpected server error.") };
}

function normalizeTopic(raw: string): NarrationTopic {
  const lower = raw.toLowerCase();
  if (lower.includes("build") || lower.includes("arch") || lower.includes("bridge") || lower.includes("struct")) {
    return "Buildings";
  }
  if (
    lower.includes("land") ||
    lower.includes("nature") ||
    lower.includes("geo") ||
    lower.includes("park") ||
    lower.includes("river") ||
    lower.includes("mountain") ||
    lower.includes("coast")
  ) {
    return "Land & Nature";
  }
  if (lower.includes("hist") || lower.includes("heritage") || lower.includes("town") || lower.includes("route")) {
    return "History";
  }
  return "Local Landmark";
}

function parseNarrationText(rawText: string): {
  title: string;
  topic: NarrationTopic;
  direction: string;
  regionName: string;
  script: string;
} {
  const cleaned = rawText.replace(/\*\*/g, "").trim();
  const lines = cleaned.split(/\r?\n/);

  let title = "";
  let topicRaw = "";
  let direction = "";
  let regionName = "";
  const bodyLines: string[] = [];
  let inScript = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!inScript) {
      if (/^TITLE:\s*/i.test(trimmed)) {
        title = trimmed.replace(/^TITLE:\s*/i, "").trim();
        continue;
      }
      if (/^TOPIC:\s*/i.test(trimmed)) {
        topicRaw = trimmed.replace(/^TOPIC:\s*/i, "").trim();
        continue;
      }
      if (/^DIRECTION:\s*/i.test(trimmed)) {
        direction = trimmed.replace(/^DIRECTION:\s*/i, "").trim();
        continue;
      }
      if (/^AREA:\s*/i.test(trimmed)) {
        regionName = trimmed.replace(/^AREA:\s*/i, "").trim();
        continue;
      }
      if (/^SCRIPT:\s*/i.test(trimmed)) {
        const rest = trimmed.replace(/^SCRIPT:\s*/i, "").trim();
        if (rest) bodyLines.push(rest);
        inScript = true;
        continue;
      }
      if (trimmed.length === 0) {
        if (title || topicRaw || direction || regionName) {
          inScript = true;
        }
        continue;
      }
    }
    bodyLines.push(trimmed);
  }

  const script = bodyLines
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();

  return {
    title: title || "Around Your Route",
    topic: normalizeTopic(topicRaw || script),
    direction: direction || "Passing nearby",
    regionName: regionName || "Along your route",
    script: script || cleaned,
  };
}

function headingToCompass(heading: number | null | undefined): string {
  if (typeof heading !== "number" || Number.isNaN(heading)) return "";
  const normalized = ((heading % 360) + 360) % 360;
  const dirs = [
    "north",
    "northeast",
    "east",
    "southeast",
    "south",
    "southwest",
    "west",
    "northwest",
  ];
  return dirs[Math.round(normalized / 45) % 8];
}

function extractGroundedSources(interaction: unknown): GroundedSource[] {
  const seen = new Set<string>();
  const sources: GroundedSource[] = [];

  const pushSource = (url: unknown, name: unknown) => {
    if (typeof url !== "string" || !url.startsWith("http")) return;
    if (seen.has(url)) return;
    seen.add(url);
    sources.push({
      url,
      name: typeof name === "string" && name.trim().length > 0 ? name.trim() : "Google Maps",
    });
  };

  if (!interaction || typeof interaction !== "object") return sources;
  const steps = (interaction as { steps?: unknown[] }).steps;
  if (!Array.isArray(steps)) return sources;

  for (const step of steps) {
    if (!step || typeof step !== "object") continue;
    const s = step as Record<string, unknown>;
    if (s.type === "google_maps_result" && Array.isArray(s.result)) {
      for (const res of s.result) {
        if (res && typeof res === "object" && Array.isArray((res as { places?: unknown[] }).places)) {
          for (const place of (res as { places: unknown[] }).places) {
            if (place && typeof place === "object") {
              const p = place as Record<string, unknown>;
              pushSource(p.url, p.name);
            }
          }
        }
      }
    } else if (s.type === "model_output" && Array.isArray(s.content)) {
      for (const block of s.content) {
        if (block && typeof block === "object" && (block as Record<string, unknown>).type === "text") {
          const anns = (block as { annotations?: unknown[] }).annotations;
          if (Array.isArray(anns)) {
            for (const ann of anns) {
              if (!ann || typeof ann !== "object") continue;
              const a = ann as Record<string, unknown>;
              if (a.type === "place_citation") {
                pushSource(a.url, a.name);
              } else if (a.type === "url_citation") {
                pushSource(a.url, a.title);
              }
            }
          }
        }
      }
    }
  }

  return sources.slice(0, 6);
}

export async function handleHealth(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method && req.method !== "GET") {
    res.setHeader?.("Allow", "GET");
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  res.status(200).json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    mapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
  });
}

export async function handleGeocode(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method && req.method !== "GET") {
    res.setHeader?.("Allow", "GET");
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  const lat = Number(getQueryParam(req, "lat"));
  const lng = Number(getQueryParam(req, "lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: "Invalid latitude or longitude coordinates." });
    return;
  }

  const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!mapsKey) {
    res.status(503).json({ error: "Maps API key is not configured on the server." });
    return;
  }

  try {
    const url = new URL("https://geocode.googleapis.com/v4/geocode/location");
    url.searchParams.set("location.latitude", String(lat));
    url.searchParams.set("location.longitude", String(lng));
    url.searchParams.set("languageCode", "en");

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": mapsKey,
        "X-Goog-FieldMask":
          "results.placeId,results.formattedAddress,results.addressComponents,results.types",
        "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
      },
    });

    if (response.status === 429) {
      res.status(429).json({ error: "Google Maps geocoding quota reached.", code: "RESOURCE_EXHAUSTED" });
      return;
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      res.status(response.status).json({
        error: "Unable to resolve current road name.",
        detail: errText.slice(0, 240),
      });
      return;
    }

    const data = (await response.json()) as {
      results?: Array<{
        formattedAddress?: string;
        addressComponents?: Array<{
          longText?: string;
          shortText?: string;
          types?: string[];
        }>;
      }>;
    };

    const first = data.results?.[0];
    let route = "";
    let locality = "";
    let region = "";

    for (const result of data.results ?? []) {
      for (const comp of result.addressComponents ?? []) {
        const types = comp.types ?? [];
        if (!route && types.includes("route")) {
          route = comp.shortText || comp.longText || "";
        }
        if (!locality && (types.includes("locality") || types.includes("postal_town") || types.includes("sublocality"))) {
          locality = comp.longText || comp.shortText || "";
        }
        if (!region && types.includes("administrative_area_level_1")) {
          region = comp.shortText || comp.longText || "";
        }
      }
    }

    const areaLabel = [locality, region].filter(Boolean).join(", ") || first?.formattedAddress || "";
    res.status(200).json({
      roadLabel: route || locality || "Open Road",
      areaLabel,
      locality,
      region,
      formattedAddress: first?.formattedAddress || "",
    });
  } catch (err) {
    const details = extractErrorDetails(err);
    res.status(details.status).json({ error: details.message });
  }
}

export async function handleNarrate(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method && req.method !== "POST") {
    res.setHeader?.("Allow", "POST");
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: "Gemini API key is not configured on the server.",
    });
    return;
  }

  const body = (await parseJsonBody(req)) as {
    lat?: number;
    lng?: number;
    heading?: number | null;
    speedMph?: number | null;
    interest?: string;
    length?: string;
    areaHint?: string;
    avoidPlaces?: string[];
  };

  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: "Valid latitude and longitude coordinates are required." });
    return;
  }

  const interest = typeof body.interest === "string" ? body.interest.trim() : "Everything";
  const length = typeof body.length === "string" ? body.length.trim() : "Standard";
  const compass = headingToCompass(body.heading);
  const speedText =
    typeof body.speedMph === "number" && Number.isFinite(body.speedMph) && body.speedMph > 2
      ? `${Math.round(body.speedMph)} mph`
      : "cruising speed";
  const avoidList = Array.isArray(body.avoidPlaces)
    ? body.avoidPlaces.filter((p): p is string => typeof p === "string" && p.trim().length > 0).slice(-16)
    : [];

  const lengthGuidance =
    length === "Brief"
      ? "Keep SCRIPT to 2 crisp, vivid sentences (roughly 40–55 words, about 18 seconds spoken)."
      : length === "Rich"
        ? "Keep SCRIPT to 6–8 engaging sentences (roughly 140–175 words, about 60 seconds spoken)."
        : "Keep SCRIPT to 4 warm, vivid sentences (roughly 80–105 words, about 35 seconds spoken).";

  const focusGuidance =
    interest === "Buildings"
      ? "Prioritize notable architecture, bridges, historic buildings, engineering feats, or civic structures visible near this location."
      : interest === "Land & Nature"
        ? "Prioritize geology, landforms, valleys, rivers, coastlines, forests, elevation shifts, or ecological stories around this location."
        : interest === "History"
          ? "Prioritize fascinating local history, heritage roads, indigenous or settlement stories, or surprising past events tied to this spot."
          : "Choose whichever single landmark, building, natural landform, or local story near these coordinates is most captivating to a traveler passing by.";

  const systemInstruction = [
    "You are a warm, knowledgeable road-trip audio narrator riding along with a driver on a long highway trip.",
    "Speak naturally for the ear—like a great documentary host—never sounding robotic, list-like, or like a Wikipedia intro.",
    "Ground your facts in real places near the provided coordinates using Google Maps.",
    "NEVER include markdown bullets, asterisks, URLs, pronunciation guides, emojis, or hashtags inside SCRIPT.",
    "Never invent distances you cannot reasonably infer; use natural phrasing like 'nearby', 'just off the road', 'around this stretch', or compass orientation when helpful.",
    "Output EXACTLY these five labeled sections in plain text and nothing else:",
    "TITLE: <short evocative 2-6 word name of the specific landmark, building, landform, or stretch>",
    "TOPIC: <one of: Buildings | Land & Nature | History | Local Landmark>",
    "DIRECTION: <very short phrase like 'Near your route', 'Just ahead', 'Along this stretch', or 'Off to the west'>",
    "AREA: <concise town/corridor/region name, e.g., Big Sur, CA>",
    "SCRIPT: <spoken narration paragraphs>",
  ].join("\n");

  const promptParts = [
    `The driver is currently at coordinates ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    body.areaHint ? `(${body.areaHint})` : "",
    compass ? `traveling roughly ${compass} at ${speedText}.` : `at ${speedText}.`,
    focusGuidance,
    lengthGuidance,
  ];
  if (avoidList.length > 0) {
    promptParts.push(
      `Already narrated on this trip (pick something genuinely DIFFERENT nearby): ${avoidList.join("; ")}.`
    );
  }

  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: promptParts.filter(Boolean).join(" "),
      system_instruction: systemInstruction,
      tools: [
        {
          type: "google_maps",
          latitude: lat,
          longitude: lng,
        },
      ],
      generation_config: {
        thinking_level: "low",
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() || "";
    if (!rawText) {
      res.status(502).json({ error: "No narration content was returned for this location." });
      return;
    }

    const parsed = parseNarrationText(rawText);
    const sources = extractGroundedSources(interaction);

    res.status(200).json({
      title: parsed.title,
      topic: parsed.topic,
      direction: parsed.direction,
      regionName: parsed.regionName,
      script: parsed.script,
      sources,
      coordinates: { lat, lng },
      generatedAt: Date.now(),
    });
  } catch (err) {
    const details = extractErrorDetails(err);
    res.status(details.status).json({ error: details.message });
  }
}

export async function handleSpeak(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method && req.method !== "POST") {
    res.setHeader?.("Allow", "POST");
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: "Gemini API key is not configured on the server.",
    });
    return;
  }

  const body = (await parseJsonBody(req)) as { text?: string; voice?: string };
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    res.status(400).json({ error: "Narration text is required for audio synthesis." });
    return;
  }
  if (text.length > 2500) {
    res.status(400).json({ error: "Narration text is too long for a single audio clip." });
    return;
  }

  const requestedVoice = typeof body.voice === "string" ? body.voice.trim() : "Kore";
  const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : "Kore";

  const styleMap: Record<string, string> = {
    Kore: "Warm, calm, engaging road-trip guide speaking clearly in a car cabin",
    Charon: "Thoughtful, rich documentary storyteller with steady measured pacing",
    Zephyr: "Bright, friendly, observant travel companion",
    Fenrir: "Deep, grounded, classic public-radio narrator",
    Puck: "Upbeat, curious travel host with gentle conversational energy",
  };

  try {
    const audioAi = getAudioAiClient();
    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text,
          annotations: [
            {
              type: "speech_metadata",
              style: styleMap[voice] || styleMap.Kore,
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: "en-US",
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "No audio stream was generated for this narration." });
      return;
    }

    res.status(200).json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
      voice,
    });
  } catch (err) {
    const details = extractErrorDetails(err);
    res.status(details.status).json({ error: details.message });
  }
}
