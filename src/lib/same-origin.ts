/** Refuses requests that another website made the browser send. */
export function isSameOrigin(request: Request, expectedOrigin: string): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  return request.headers.get("origin") === expectedOrigin;
}
