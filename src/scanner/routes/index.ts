import type { Project } from "../code";
import type { Hit } from "../types";
import { edgeFunctions } from "./edge";
import { judge } from "./judge";
import { nextRoutes } from "./next";
import { serverRoutes } from "./server";

export function checkRoutes(project: Project): { hits: Hit[]; routes: number } {
  const routes = [...nextRoutes(project), ...serverRoutes(project), ...edgeFunctions(project)];
  return { hits: judge(routes), routes: routes.length };
}
