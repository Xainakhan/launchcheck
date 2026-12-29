const SAME_ORIGIN = "same-origin";

/** Refuses requests that another website made the browser send. */
export function isSameOrigin(request: Request, expectedOrigin: string): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== SAME_ORIGIN) return false;
  return request.headers.get("origin") === expectedOrigin;
}
