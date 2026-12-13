// iOS can leave an apparently running AudioContext attached to an inactive
// output after an app switch. Retire that session and unlock a fresh one on
// the returning gesture, even if that gesture only dismisses the pause menu.
export function gameAudio(target, signal) {
  const doc = target.document;
  const Context = target.AudioContext ?? target.webkitAudioContext;
  let context,
    muted = false,
    played = false;
  function retire() {
    const old = context;
    context = undefined;
    if (old && old.state !== "closed") old.close().catch(() => {});
  }
  function wake(gesture = false) {
    if (!Context || signal.aborted || muted || doc.hidden) return;
    if (
      gesture &&
      (context?.state === "interrupted" || context?.state === "closed")
    )
      retire();
    if (!context && gesture) {
      try {
        context = new Context();
      } catch {
        // Audio may still be unavailable during an incoming phone call.
        return;
      }
    }
    if (context && ["suspended", "interrupted"].includes(context.state)) {
      const current = context;
      current.resume().catch(() => {
        if (context === current && current.state !== "running") retire();
      });
    }
    return context;
  }
  const foreground = () => (doc.hidden ? retire() : wake());
  const unlock = () => {
    if (played) wake(true);
  };
  doc.addEventListener("visibilitychange", foreground, { signal });
  target.addEventListener("pagehide", retire, { signal });
  for (const name of ["pageshow", "focus"])
    target.addEventListener(name, foreground, { signal });
  for (const name of ["pointerup", "touchend", "keydown", "click"])
    target.addEventListener(name, unlock, {
      signal,
      capture: true,
      passive: true,
    });
  signal.addEventListener("abort", retire, { once: true });

  function tone(freq, to, length, gain, type = "sine") {
    played = true;
    const audio = wake(true);
    if (!audio) return;
    const o = audio.createOscillator(),
      v = audio.createGain(),
      t = audio.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + length);
    v.gain.setValueAtTime(gain, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(v).connect(audio.destination);
    o.start();
    o.stop(t + length);
  }
  return {
    tone,
    toggle() {
      muted = !muted;
      if (muted) retire();
      else tone(530, 730, 0.2, 0.09);
      return muted;
    },
  };
}
