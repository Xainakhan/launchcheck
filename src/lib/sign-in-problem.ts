import { AppParam, AppPath } from "./paths";

/** Why a sign-in stopped. The home page shows a message for each. */
export enum SignInProblem {
  Unfinished = "signin",
  Busy = "busy",
  NotSetUp = "setup",
}

const MESSAGES: Record<SignInProblem, string> = {
  [SignInProblem.Unfinished]: "Sign-in did not finish. Please try again.",
  [SignInProblem.Busy]: "Too many sign-in tries. Wait a few minutes, then try again.",
  [SignInProblem.NotSetUp]: "Checks are not switched on yet. Please come back soon.",
};

const isSignInProblem = (value: unknown): value is SignInProblem => Object.values<unknown>(SignInProblem).includes(value);

export const signInProblemUrl = (base: string, problem: SignInProblem) => `${base}${AppPath.Home}?${AppParam.Problem}=${problem}`;

/** The value comes from the address bar, so anything we don't know is ignored. */
export const signInProblemMessage = (value: unknown): string | undefined => (isSignInProblem(value) ? MESSAGES[value] : undefined);
