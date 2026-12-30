import { booking } from "./booking";
import { express } from "./express";
import { notes } from "./notes";
import { safe } from "./safe";
import { shop } from "./shop";

export type { Sample } from "./types";
export { shop };
export const samples = [shop, notes, booking, express, safe];
