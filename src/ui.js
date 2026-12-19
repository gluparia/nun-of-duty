import { goldenMultiplier, priestMultiplier } from "./round.js";

export function languageFor(nav) {
  const choices = nav?.languages?.length ? nav.languages : [nav?.language];
  for (const locale of choices) {
    const language = locale?.toLowerCase().split("-")[0];
    if (language === "it" || language === "en") return language;
  }
  return "en";
}

export const labels = {
  en: {
    score: "Score",
    hearts: (count) => count + " of 3 hearts",
    sound: "Toggle sound",
    pause: "Pause",
    pauseHint: "<kbd>ESC</kbd> to pause",
    reload: "Reload",
    jammed: "Jammed",
    rotate: "Turn to landscape",
    rotateHelp: "Rotate your device or widen the window to play.",
    paused: "Paused",
    gameOver: "Game over",
    resume: "Resume",
    clickToResume: "Click to resume",
    restart: "Restart",
    again: "Play again",
    scores: "High scores",
    scoreFilter: "Filter by control mode",
    all: "All",
    tilt: "Tilt",
    drag: "Drag",
    mouse: "Mouse",
    player: "Player name (public)",
    save: "Save",
    saving: "Saving…",
    expiry: "scores disappear after 30 days",
    unranked: "No connection at start. Score cannot be saved.",
    unverified: "The server could not verify this score.",
    invalidName: "Use a name with letters or numbers, up to 18 characters.",
    saved: (rank, group) => "Score saved. " + group + " #" + rank,
    savedBest: (rank, group, best) =>
      "Saved. Best " + best + " · " + group + " #" + rank,
    outside: "Your score did not reach the top 50.",
    failed: "Couldn’t save. Try again.",
    previous: "Previous page",
    next: "Next page",
    retry: "Retry",
    loading: "Loading scores…",
    unavailable: "Scores unavailable.",
    empty: "No scores yet.",
    back: "Back",
    rules: `Stop zombies to keep your hearts. Act fast for more points. Headshots deal 2–4 damage. Nun headshots score ×2. Save the boy for ×${priestMultiplier}. Gold takes 1 per headshot and scores ×${goldenMultiplier}.`,
    controls:
      "Tilt, drag, or use both to aim. Tap or press Space to fire. Tap the cylinder or press R to reload.",
    headshot: "Headshot ×2",
    goldKill: `Golden Nun ×${goldenMultiplier}`,
    goldReward: "6 golden shots · One hit per kill · No jams",
    goldenRounds: (n) => "Golden shots left: " + n,
    goldHint: "Aim for the head",
    rescued: `Boy saved ×${priestMultiplier}`,
    lost: `Boy lost ×${priestMultiplier}`,
    damage: (amount) => "Headshot · " + amount + " damage",
    aim: "Move your phone to aim",
    howTo: "How to play",
    tiltHelp:
      "<b>Tilt to aim.</b> Allow access to your accelerometer when asked.",
    noTilt: "<b>Tilt aiming</b> needs a device with an accelerometer.",
    dragHelp: "<b>Drag to aim.</b> Playing without tilt can be harder.",
    fireHelp:
      "<b>Tap anywhere to fire.</b> While dragging, tap with a second finger.",
    reloadHelp: "<b>Tap the cylinder to reload.</b>",
    mouseAim: "Move the mouse to aim.",
    mouseDrag: "Drag to aim.",
    mouseFire: "Left-click or press Space to fire.",
    mousePlay: "Play with mouse",
    muteKey: "Sound on/off",
    sensitivity: "Mouse sensitivity",
    mouseFallback: "Mouse capture unavailable. Drag to aim.",
    allowTilt: "Enable tilt",
    dragOnly: "Drag only",
    play: "Play",
    motionError: "Couldn’t request motion access. Drag to aim.",
    blocked:
      "Motion access blocked. Check Safari’s site settings or drag to aim.",
    denied: "Motion access denied. Drag to aim.",
    noWebGL:
      "WebGL 2 is unavailable. Enable hardware acceleration or use a compatible device.",
    recovery: "Graphics paused. Waiting for WebGL to recover…",
    loadError: "Unable to load the game. Refresh to retry.",
    fullScreen: "Play full screen",
    enterScreen: "Full screen",
    exitScreen: "Exit full screen",
    screenError: "Couldn’t change full screen mode.",
    reason: "Add the game to your Home Screen to hide the browser bars.",
    screenReason: "Hide the browser bars for more room to play.",
    dismiss: "Dismiss",
    share: "Tap <b>Share</b> in Safari. If it’s hidden, tap <b>•••</b> first.",
    addHome: "Tap <b>Add to Home Screen</b>.",
    webApp: "Turn on <b>Open as Web App</b> if shown. Tap <b>Add</b>.",
    launch: "Open <b>Nun of Duty</b> from your Home Screen.",
    playHere: "Continue in browser",
  },
  it: {
    score: "Punteggio",
    hearts: (count) => (count === 1 ? "1 cuore su 3" : count + " cuori su 3"),
    sound: "Attiva o disattiva l’audio",
    pause: "Pausa",
    pauseHint: "<kbd>ESC</kbd> per mettere in pausa",
    reload: "Ricarica",
    jammed: "Arma inceppata",
    rotate: "Ruota in orizzontale",
    rotateHelp: "Ruota il dispositivo o allarga la finestra per giocare.",
    paused: "In pausa",
    gameOver: "Partita finita",
    resume: "Riprendi",
    clickToResume: "Clicca per riprendere",
    restart: "Ricomincia",
    again: "Gioca ancora",
    scores: "Classifica",
    scoreFilter: "Filtra per tipo di controllo",
    all: "Tutti",
    tilt: "Inclina",
    drag: "Trascina",
    mouse: "Mouse",
    player: "Nome pubblico",
    save: "Salva",
    saving: "Salvataggio…",
    expiry: "i punteggi scompaiono dopo 30 giorni",
    unranked: "Nessuna connessione all’avvio. Punteggio non salvabile.",
    unverified: "Il server non ha potuto verificare il punteggio.",
    invalidName: "Usa un nome con lettere o numeri, fino a 18 caratteri.",
    saved: (rank, group) => "Punteggio salvato. " + group + " n. " + rank,
    savedBest: (rank, group, best) =>
      "Salvato. Record " + best + " · " + group + " n. " + rank,
    outside: "Il punteggio non rientra nei primi 50.",
    failed: "Salvataggio non riuscito. Riprova.",
    previous: "Pagina precedente",
    next: "Pagina successiva",
    retry: "Riprova",
    loading: "Caricamento…",
    unavailable: "Classifica non disponibile.",
    empty: "Nessun punteggio.",
    back: "Indietro",
    rules: `Ferma le zombie per salvare i cuori. La velocità premia. I colpi alla testa infliggono 2–4 danni (suore ×2). Salva il bambino per ×${priestMultiplier}. Le suore d’oro subiscono 1 danno alla testa (×${goldenMultiplier}).`,
    controls:
      "Per mirare, inclina il telefono, trascina o fai entrambe le cose. Tocca o premi Spazio per sparare. Tocca il tamburo o premi R per ricaricare.",
    headshot: "Colpo alla testa ×2",
    goldKill: `Suora d’oro ×${goldenMultiplier}`,
    goldReward: "6 colpi d’oro · Un colpo per nemico · Zero inceppamenti",
    goldenRounds: (n) => "Colpi d’oro rimasti: " + n,
    rescued: `Bambino salvo ×${priestMultiplier}`,
    lost: `Bambino perso ×${priestMultiplier}`,
    goldHint: "Mira alla testa",
    damage: (amount) =>
      "Colpo alla testa · " + amount + (amount === 1 ? " danno" : " danni"),
    aim: "Muovi il telefono per mirare",
    howTo: "Come si gioca",
    tiltHelp:
      "<b>Inclina per mirare.</b> Consenti l’accesso all’accelerometro.",
    noTilt:
      "<b>Per mirare inclinando il dispositivo</b> serve un accelerometro.",
    dragHelp:
      "<b>Trascina per mirare.</b> Senza sensore può essere più difficile.",
    fireHelp:
      "<b>Tocca ovunque per sparare.</b> Mentre trascini, tocca con un altro dito.",
    reloadHelp: "<b>Tocca il tamburo per ricaricare.</b>",
    mouseAim: "Muovi il mouse per mirare.",
    mouseDrag: "Trascina per mirare.",
    mouseFire: "Clic sinistro o Spazio per sparare.",
    mousePlay: "Gioca con il mouse",
    muteKey: "Audio on/off",
    sensitivity: "Sensibilità del mouse",
    mouseFallback: "Controllo del mouse non disponibile. Trascina per mirare.",
    allowTilt: "Attiva movimento",
    dragOnly: "Solo trascinamento",
    play: "Gioca",
    motionError:
      "Impossibile richiedere l’accesso al movimento. Trascina per mirare.",
    blocked:
      "Accesso al movimento bloccato. Controlla le impostazioni del sito in Safari o trascina per mirare.",
    denied: "Accesso al movimento negato. Trascina per mirare.",
    noWebGL:
      "WebGL 2 non disponibile. Attiva l’accelerazione hardware o usa un dispositivo compatibile.",
    recovery: "Grafica in pausa. Attendi il ripristino di WebGL…",
    loadError:
      "Impossibile caricare il gioco. Ricarica la pagina per riprovare.",
    fullScreen: "Gioca a tutto schermo",
    enterScreen: "Schermo intero",
    exitScreen: "Esci da schermo intero",
    screenError: "Impossibile cambiare la modalità a schermo intero.",
    reason:
      "Aggiungi il gioco alla schermata Home per nascondere le barre del browser.",
    screenReason:
      "Nascondi le barre del browser per avere più spazio per giocare.",
    dismiss: "Chiudi",
    share:
      "In Safari tocca <b>Condividi</b>. Se non lo vedi, tocca <b>•••</b>.",
    addHome: "Tocca <b>Aggiungi alla schermata Home</b>.",
    webApp:
      "Attiva <b>Apri come app web</b> se presente. Tocca <b>Aggiungi</b>.",
    launch: "Apri <b>Nun of Duty</b> dalla schermata Home.",
    playHere: "Continua nel browser",
  },
};

const language = languageFor(globalThis.navigator);
export const ui = labels[language];

export function localizePage(doc) {
  doc.documentElement.lang = language;
  // Only the fixed, bundled instructions contain markup for emphasis.
  for (const el of doc.querySelectorAll("[data-copy]"))
    el.innerHTML = ui[el.dataset.copy];
  for (const key of ["sound", "pause", "reload", "previous", "next"]) {
    const button = doc.getElementById(key);
    button.setAttribute("aria-label", ui[key]);
    button.title = ui[key] + (key === "reload" ? " (R)" : "");
  }
  doc.getElementById("hearts").setAttribute("aria-label", ui.hearts(3));
}

// The modal makes controls outside it inert. Move the same sound button
// into the dialog so its icon and pressed state follow the audio setting.
export function setupPlayControls(canvas, signal, toggleSound) {
  const doc = canvas.ownerDocument;
  const sound = doc.getElementById("sound");
  const pause = doc.getElementById("pause");
  const nav = pause.parentElement;
  const hint = doc.getElementById("pause-hint");
  const title = doc.querySelector("#menu .game-title");
  sound.addEventListener(
    "click",
    () => {
      const muted = toggleSound();
      sound.setAttribute("aria-pressed", String(!muted));
      sound
        .querySelector("use")
        .setAttribute("href", muted ? "#silent" : "#audio");
    },
    { signal },
  );

  function sync() {
    const paused = sound.parentElement === title;
    const aiming = doc.pointerLockElement === canvas;
    nav.hidden = paused || aiming;
    hint.hidden = paused || !aiming;
  }
  doc.addEventListener("pointerlockchange", sync, { signal });
  sync();
  return function setControlsPaused(paused) {
    if (paused) title.append(sound);
    else pause.before(sound);
    sync();
  };
}

// Escape can leave the scores panel. Mouse play resumes only from the
// button so the browser gets a fresh click for pointer lock.
export function setupMenuEscape(menu, signal, { mouse, scores, resume }) {
  function back() {
    if (!scores.back() && mouse?.mode !== "mouse") resume();
  }
  const win = menu.ownerDocument.defaultView;
  let held = false;
  const reset = () => {
    held = false;
  };
  win.addEventListener(
    "keydown",
    (event) => {
      if (!menu.open || event.key !== "Escape") return;
      event.preventDefault();
      if (!event.repeat) held = true;
    },
    { signal },
  );
  win.addEventListener(
    "keyup",
    (event) => {
      if (event.key !== "Escape" || !held) return;
      event.preventDefault();
      reset();
      if (menu.open) back();
    },
    { signal },
  );
  // Keep platform back gestures working without handling Escape twice.
  menu.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      if (!held) back();
    },
    { signal },
  );
  menu.addEventListener("close", reset, { signal });
  win.addEventListener("blur", reset, { signal });
}
