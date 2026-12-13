const dismissedKey = "nun-of-duty.home-tip";

// Safari does not report which bars are up. Compare the playable height
// with the screen's short side, even when iOS reports portrait dimensions.
export function needsHomeTip(win) {
  const { navigator, screen, innerWidth, innerHeight, visualViewport } = win;
  if (
    innerWidth <= innerHeight ||
    !/\biPhone\b.*\bVersion\/.*\bSafari\//.test(navigator.userAgent) ||
    navigator.standalone ||
    win.matchMedia("(display-mode: standalone), (display-mode: fullscreen)")
      .matches
  )
    return false;

  const height = Math.min(innerHeight, visualViewport?.height || innerHeight);
  return Math.min(screen.height, screen.width) - height >= 40;
}

export function createHomeTip(win, dialog, signal, onDismiss) {
  let dismissed = false;
  try {
    dismissed = win.sessionStorage.getItem(dismissedKey) === "1";
  } catch {
    // The in-memory flag still works when website data is blocked.
  }

  function dismiss(event) {
    event.preventDefault();
    dismissed = true;
    try {
      win.sessionStorage.setItem(dismissedKey, "1");
    } catch {
      // Keep the dismissal for the lifetime of this page.
    }
    dialog.close();
    onDismiss();
  }

  dialog.querySelector("button").addEventListener("click", dismiss, { signal });
  dialog.addEventListener("cancel", dismiss, { signal });
  return function update(eligible) {
    if (!eligible || dismissed || !needsHomeTip(win)) {
      if (dialog.open) dialog.close();
    } else if (!dialog.open) dialog.showModal();
  };
}
