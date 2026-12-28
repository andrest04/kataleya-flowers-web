export function preferredScrollBehavior(): ScrollBehavior {
  const reducesMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return reducesMotion ? "instant" : "smooth";
}
