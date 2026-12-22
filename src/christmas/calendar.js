// Use the first input that starts the round. Pausing or walking to another scene
// never changes the event for a game already in progress.
const zurich = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Zurich",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  calendar: "gregory",
  numberingSystem: "latn",
});

export function christmasAt(start) {
  const parts = Object.fromEntries(
    zurich.formatToParts(start).map(({ type, value }) => [type, value]),
  );
  return (
    parts.year === "2026" &&
    parts.month === "12" &&
    (parts.day === "25" || parts.day === "26")
  );
}

export function christmasNow() {
  return (
    import.meta.env?.DEV === true ||
    import.meta.env?.MODE === "christmas-dev" ||
    christmasAt(new Date())
  );
}
