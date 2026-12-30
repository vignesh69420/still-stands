/**
 * Produck's provider catalogue, as its quickstart page listed it on 30 December 2026.
 * The page draws the switchboard from it, and the agent uses it to tell which services
 * answer on a Produck key alone. Which service suits a claim is never written here:
 * the agent asks Produck that every time.
 */
export interface Service {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly routes: number;
  /** What the service itself asks for, on top of the Produck key. */
  readonly auth: string;
}

const row = (id: string, name: string, category: string, routes: number, auth = ""): Service => ({
  id,
  name,
  category,
  routes,
  auth,
});

export const CATALOGUE: readonly Service[] = [
  row("apollo", "Apollo", "Company data", 87, "key"),
  row("asana", "Asana", "Productivity", 311, "key"),
  row("assemblyai", "AssemblyAI", "AI and media", 10, "key"),
  row("cal-com", "Cal.com", "Productivity", 491, "key"),
  row("clerk", "Clerk", "Identity", 271, "key"),
  row("coingecko", "CoinGecko", "Markets", 67),
  row("companyenrich", "CompanyEnrich", "Company data", 38, "key"),
  row("deepgram", "Deepgram", "AI and media", 50, "key"),
  row("defillama", "DefiLlama", "Markets", 31),
  row("discord", "Discord", "Messaging", 250, "key"),
  row("elevenlabs", "ElevenLabs", "AI and media", 625, "key"),
  row("exa", "Exa", "Web search", 64, "key"),
  row("fal", "fal", "AI and media", 90, "key"),
  row("figma", "Figma", "Productivity", 59, "key"),
  row("finnhub", "Finnhub", "Markets", 105, "key"),
  row("firecrawl", "Firecrawl", "Web search", 62, "key"),
  row("frankfurter", "Frankfurter", "Currencies", 9),
  row("github", "GitHub", "Developer", 1307),
  row("gitlab", "GitLab", "Developer", 1870, "key"),
  row("gleif", "GLEIF", "Company records", 7),
  row("graphhopper", "GraphHopper", "Maps", 20, "key"),
  row("hackernews", "Hacker News", "News", 7),
  row("heygen", "HeyGen", "AI and media", 53, "key"),
  row("hubspot", "HubSpot", "Company data", 13, "key"),
  row("hugging-face", "Hugging Face", "AI and media", 411, "key"),
  row("jina", "Jina AI Reader", "Web search", 67, "key"),
  row("mistral", "Mistral AI", "AI and media", 381, "key"),
  row("notion", "Notion", "Productivity", 70, "key"),
  row("nws", "US Weather Service", "Weather", 71),
  row("openai", "OpenAI", "AI and media", 437, "key"),
  row("openalex", "OpenAlex", "Research papers", 92),
  row("open-meteo", "Open-Meteo", "Weather", 1),
  row("open-meteo-geocoding", "Open-Meteo Places", "Maps", 2),
  row("openrouter", "OpenRouter", "AI and media", 216, "key"),
  row("osv", "OSV", "Developer", 1),
  row("parallel", "Parallel", "Web search", 41, "key"),
  row("paypal", "PayPal", "Payments", 9, "key"),
  row("perplexity", "Perplexity", "Web search", 55, "key"),
  row("plaid", "Plaid", "Payments", 354, "key"),
  row("posthog", "PostHog", "Developer", 3101, "key"),
  row("qdrant", "Qdrant", "Developer", 71, "key"),
  row("replicate", "Replicate", "AI and media", 36, "key"),
  row("resend", "Resend", "Messaging", 150, "key"),
  row("sendgrid", "SendGrid", "Messaging", 3, "key"),
  row("sentry", "Sentry", "Developer", 295, "key"),
  row("spotify", "Spotify", "AI and media", 55, "key"),
  row("stripe", "Stripe", "Payments", 612, "key"),
  row("supabase", "Supabase", "Developer", 176, "key"),
  row("supadata", "Supadata", "AI and media", 21, "key"),
  row("tavily", "Tavily", "Web search", 10, "key"),
  row("together", "Together AI", "AI and media", 198, "key"),
  row("twelve-data", "Twelve Data", "Markets", 187, "key"),
  row("twilio", "Twilio", "Messaging", 58, "key"),
  row("vercel", "Vercel", "Developer", 554, "key"),
  row("wikipedia", "Wikipedia", "Reference", 49),
];

const byId = new Map(CATALOGUE.map((service) => [service.id, service]));

export const service = (id: string): Service | undefined => byId.get(id);
export const serviceName = (id: string): string => byId.get(id)?.name ?? id;
export const isOpen = (id: string): boolean => byId.get(id)?.auth === "";
export const OPEN_SERVICES: readonly Service[] = CATALOGUE.filter((entry) => entry.auth === "");
