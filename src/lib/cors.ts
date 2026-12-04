export const ACTIONS_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.1.3",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};

export function withCors(init: ResponseInit = {}): ResponseInit {
  return {
    ...init,
    headers: { ...ACTIONS_CORS_HEADERS, ...(init.headers as Record<string, string> | undefined) },
  };
}

/** Every Action route answers OPTIONS with the same headers and an empty body. */
export function optionsResponse(): Response {
  return new Response(null, withCors({ status: 200 }));
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), withCors({ status, headers: { "Content-Type": "application/json" } }));
}

/** A wallet shows `message` as a toast, so it must be a sentence a person can act on. */
export function actionError(message: string, status = 400): Response {
  return json({ message }, status);
}
