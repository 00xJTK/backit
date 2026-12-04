import { ACTIONS_CORS_HEADERS, actionError, json, optionsResponse } from "@/lib/cors";

export const dynamic = "force-dynamic";

const RULES = [
  { pathPattern: "/b/predict/**", apiPath: "/api/actions/predict/**" },
  { pathPattern: "/b/perp/**", apiPath: "/api/actions/perp/**" },
  { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
];

export function GET(): Response {
  return new Response(JSON.stringify({ rules: RULES }), {
    status: 200,
    headers: { ...ACTIONS_CORS_HEADERS, "Content-Type": "application/json" },
  });
}

export function OPTIONS(): Response {
  return optionsResponse();
}
