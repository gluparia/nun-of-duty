export function isAppleTouchDevice(nav) {
  return (
    /iPhone|iPad|iPod/.test(nav?.userAgent) ||
    (nav?.maxTouchPoints > 1 &&
      (nav.platform === "MacIntel" || /Macintosh/.test(nav.userAgent)))
  );
}

export function isAndroid(nav) {
  return (
    nav.userAgentData?.platform === "Android" ||
    /\bAndroid\b/i.test(nav.userAgent)
  );
}
