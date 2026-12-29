/** Joins class names and leaves out the empty ones. */
export const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");
