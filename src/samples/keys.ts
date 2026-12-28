/**
 * Made-up keys for tests and the example report. They are put together at run
 * time so that GitHub and other scanners do not mistake them for real ones.
 */
const filler = "q7Zr2Lm9Xc4Vb8Nk1Tp6Wd3Hs5Jf0GyRuEaQoIi";
const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");

export const fake = {
  openai: ["sk", "proj", filler + filler].join("-"),
  anthropic: ["sk", "ant", "api03", filler + filler].join("-"),
  stripeLive: ["sk", "live", filler.slice(0, 28)].join("_"),
  stripePublishable: ["pk", "live", filler.slice(0, 28)].join("_"),
  resend: ["re", "Zk3v9QaB", filler.slice(0, 24)].join("_"),
  aws: "AKI" + "A" + "Q3EGRZ7LMN4PX2TV",
  google: "AI" + "za" + (filler + filler).slice(0, 35),
  postgres: ["postgres", "://owner:", "Wq8zLr2m", "@ep-cool-lake.eu-west-2.aws.neon.tech/app"].join(""),
  serviceRole: [b64({ alg: "HS256", typ: "JWT" }), b64({ iss: "supabase", ref: "qzlwmdkeorit", role: "service_role" }), filler + "abc"].join("."),
  anon: [b64({ alg: "HS256", typ: "JWT" }), b64({ iss: "supabase", ref: "qzlwmdkeorit", role: "anon" }), filler + "abc"].join("."),
  generic: "h4Tz9pQw2Lk8Vn3Xc6Rb",
};
