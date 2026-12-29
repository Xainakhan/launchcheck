import { scan } from "@/scanner";
import { shop } from "./shop";

/** The report on the sample shop, shown on the home page and at /example. */
export const exampleReport = scan(new Map(Object.entries(shop.files)));
export const EXAMPLE_NAME = "An example shop";
