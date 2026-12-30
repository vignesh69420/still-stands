/**
 * Produck's catalogue, as its API listed it on 30 December 2026. The page draws the switchboard
 * from it. Which service suits a claim is never written here: the agent asks Produck that every time.
 */
export interface Service {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly routes: number;
  /** Routes that answer on a Produck key alone, with no account of your own at the service. */
  readonly open: number;
}

const row = (id: string, name: string, category: string, routes: number, open: number): Service => ({
  id,
  name,
  category,
  routes,
  open,
});

export const CATALOGUE: readonly Service[] = [
  row("apollo", "Apollo", "Company data", 86, 1),
  row("asana", "Asana", "Productivity", 310, 0),
  row("assemblyai", "AssemblyAI", "AI and media", 10, 0),
  row("cal-com", "Cal.com", "Productivity", 491, 0),
  row("clerk", "Clerk", "Identity", 255, 1),
  row("coingecko", "CoinGecko", "Markets", 67, 3),
  row("companyenrich", "CompanyEnrich", "Company data", 38, 2),
  row("deepgram", "Deepgram", "AI and media", 49, 0),
  row("defillama", "DefiLlama", "Markets", 29, 3),
  row("discord", "Discord", "Messaging", 250, 0),
  row("elevenlabs", "ElevenLabs", "AI and media", 587, 0),
  row("exa", "Exa", "Web search", 63, 1),
  row("fal", "fal", "AI and media", 89, 0),
  row("figma", "Figma", "Productivity", 55, 0),
  row("finnhub", "Finnhub", "Markets", 105, 3),
  row("firecrawl", "Firecrawl", "Web search", 59, 1),
  row("frankfurter", "Frankfurter", "Currencies", 9, 9),
  row("github", "GitHub", "Developer", 1269, 9),
  row("gitlab", "GitLab", "Developer", 1854, 0),
  row("gleif", "GLEIF", "Company records", 7, 2),
  row("graphhopper", "GraphHopper", "Maps", 20, 2),
  row("hackernews", "Hacker News", "News", 7, 6),
  row("heygen", "HeyGen", "AI and media", 53, 0),
  row("hubspot", "HubSpot", "Company data", 13, 0),
  row("hugging-face", "Hugging Face", "AI and media", 411, 2),
  row("jina", "Jina AI Reader", "Web search", 67, 0),
  row("mistral", "Mistral AI", "AI and media", 370, 0),
  row("notion", "Notion", "Productivity", 69, 0),
  row("nws", "US Weather Service", "Weather", 66, 4),
  row("openai", "OpenAI", "AI and media", 376, 0),
  row("openalex", "OpenAlex", "Research papers", 90, 3),
  row("open-meteo", "Open-Meteo", "Weather", 1, 1),
  row("open-meteo-geocoding", "Open-Meteo Places", "Maps", 2, 2),
  row("openrouter", "OpenRouter", "AI and media", 215, 7),
  row("osv", "OSV", "Developer", 1, 1),
  row("parallel", "Parallel", "Web search", 41, 1),
  row("paypal", "PayPal", "Payments", 9, 0),
  row("perplexity", "Perplexity", "Web search", 55, 0),
  row("plaid", "Plaid", "Payments", 305, 0),
  row("posthog", "PostHog", "Developer", 3091, 0),
  row("qdrant", "Qdrant", "Developer", 71, 0),
  row("replicate", "Replicate", "AI and media", 36, 1),
  row("resend", "Resend", "Messaging", 146, 0),
  row("sendgrid", "SendGrid", "Messaging", 3, 0),
  row("sentry", "Sentry", "Developer", 293, 0),
  row("spotify", "Spotify", "AI and media", 55, 0),
  row("stripe", "Stripe", "Payments", 606, 0),
  row("supabase", "Supabase", "Developer", 173, 0),
  row("supadata", "Supadata", "AI and media", 19, 4),
  row("tavily", "Tavily", "Web search", 10, 1),
  row("together", "Together AI", "AI and media", 193, 0),
  row("twelve-data", "Twelve Data", "Markets", 187, 2),
  row("twilio", "Twilio", "Messaging", 58, 0),
  row("vercel", "Vercel", "Developer", 538, 33),
  row("wikipedia", "Wikipedia", "Reference", 46, 3),
];

const byId = new Map(CATALOGUE.map((service) => [service.id, service]));

export const service = (id: string): Service | undefined => byId.get(id);
export const serviceName = (id: string): string => byId.get(id)?.name ?? id;
export const OPEN_SERVICES: readonly Service[] = CATALOGUE.filter((entry) => entry.open > 0);
/** Open web-search / page-reader services whose quotes belong to the underlying page, not the search engine itself. */
export const WEB_SEARCH_IDS: readonly string[] = ["exa", "tavily", "firecrawl", "parallel"];
const WEB_SEARCH_SET = new Set(WEB_SEARCH_IDS);
export const isWebSearch = (id: string): boolean => WEB_SEARCH_SET.has(id);
