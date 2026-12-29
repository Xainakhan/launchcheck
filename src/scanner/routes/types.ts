import type { Signals } from "../signals";

export enum RouteKind {
  Api = "api",
  Action = "action",
  Page = "page",
}

export enum HttpMethod {
  Get = "GET",
  Post = "POST",
  Put = "PUT",
  Patch = "PATCH",
  Delete = "DELETE",
  Any = "ANY",
}

export interface Route {
  kind: RouteKind;
  /** Pages and server actions have none. */
  method: HttpMethod | null;
  path: string;
  file: string;
  line: number;
  signals: Signals;
  /** Something in front of the route (middleware, a layout) already checks the login. */
  guarded: boolean;
  limited: boolean;
}
