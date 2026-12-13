import { ui } from "./ui.js";
const pageSize = 5;
const nameKey = "nun-of-duty.player";
let endpoint;

// Local HTTP playtests may lack the secure-context randomUUID method.
function randomId() {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

async function loadBoard(entry, signal) {
  const options = { signal, cache: "no-store", credentials: "omit" };
  if (!endpoint) {
    const config = await fetch("./score-service.json", options);
    if (!config.ok) throw Error("Missing score service");
    endpoint = (await config.json()).url;
  }
  const response = await fetch(
    endpoint,
    entry
      ? {
          ...options,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry),
        }
      : options,
  );
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}

export function setupScores(menu, signal) {
  const locale = document.documentElement.lang === "it" ? "it-IT" : "en-GB";
  const dateLabel = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
  });
  const fullDate = new Intl.DateTimeFormat(locale, { dateStyle: "long" });
  const get = (id) => menu.querySelector("#" + id);
  const panel = get("scoreboard"),
    form = get("entry"),
    field = get("player");
  const note = get("entry-note"),
    save = get("save-score"),
    toggle = get("show-scores");
  const list = get("score-list"),
    status = get("board-status");
  let lastName = "",
    page = 0,
    entries = [],
    rank = 0,
    score,
    run,
    request,
    timer;
  try {
    lastName = sessionStorage.getItem(nameKey) || "";
  } catch {
    /* Memory only. */
  }

  function render() {
    const pages = Math.max(1, Math.ceil(entries.length / pageSize));
    page = Math.max(0, Math.min(page, pages - 1));
    const start = page * pageSize;
    list.replaceChildren();
    for (const [index, row] of entries
      .slice(start, start + pageSize)
      .entries()) {
      const place = start + index + 1;
      const li = document.createElement("li");
      if (place === rank) li.className = "mine";
      const name = document.createElement("bdi");
      name.textContent = row.name;
      const points = document.createElement("b");
      points.textContent = row.score;
      const position = document.createElement("span");
      position.textContent = place;
      const date = document.createElement("time");
      date.dateTime = new Date(row.submittedAt).toISOString();
      date.textContent = dateLabel.format(row.submittedAt);
      date.title = fullDate.format(row.submittedAt);
      date.setAttribute("aria-label", date.title);
      li.append(position, name, date, points);
      list.append(li);
    }
    get("pages").textContent = page + 1 + " / " + pages;
    get("previous").disabled = page === 0;
    get("next").disabled = page + 1 >= pages;
  }

  function cancel() {
    clearTimeout(timer);
    request?.abort();
    request = null;
  }
  async function update(entry) {
    cancel();
    const current = (request = new AbortController());
    const timeout = setTimeout(() => current.abort(), 9000);
    get("retry").hidden = true;
    if (!entry && entries.length) {
      entries = [];
      render();
    }
    status.textContent = entries.length ? "" : ui.loading;
    if (entry) {
      field.disabled = save.disabled = true;
      note.textContent = ui.saving;
    }
    try {
      const data = await loadBoard(entry, current.signal);
      if (request !== current) return;
      entries = data.entries;
      status.textContent = entries.length ? "" : ui.empty;
      rank = data.rank || 0;
      if (entry) {
        note.textContent = rank ? ui.saved(rank) : ui.outside;
        if (rank) page = Math.floor((rank - 1) / pageSize);
        form.classList.add("done");
      }
      render();
      // An open board must also drop expired entries, even if no one plays.
      if (data.refreshAfter !== null)
        timer = setTimeout(
          () => update(),
          Math.min(2147483647, Math.max(250, data.refreshAfter)),
        );
    } catch (error) {
      if (request !== current) return;
      if (entry) {
        field.disabled = save.disabled = false;
        note.textContent = error.message === "400" ? ui.invalidName : ui.failed;
      }
      if (!entries.length) {
        status.textContent = ui.unavailable;
        get("retry").hidden = false;
      } else status.textContent = "";
    } finally {
      clearTimeout(timeout);
    }
  }
  function show(value) {
    panel.hidden = !value;
    get("intro").hidden = value;
    menu.classList.toggle("with-scores", value);
    toggle.querySelector("span").textContent = value ? ui.back : ui.scores;
    if (value) {
      entries = [];
      page = rank = 0;
      render();
      update();
    } else cancel();
  }
  function open(ended, points) {
    score = points;
    toggle.hidden = ended;
    form.hidden = !ended;
    if (ended) {
      run = crypto.randomUUID?.() ?? randomId();
      field.value = lastName;
      field.disabled = save.disabled = false;
      note.textContent = "";
      form.classList.remove("done");
    }
    show(ended);
  }
  function back() {
    if (panel.hidden || !form.hidden) return false;
    show(false);
    return true;
  }
  const on = (el, event, fn) => el.addEventListener(event, fn, { signal });
  on(toggle, "click", () => show(panel.hidden));
  on(get("previous"), "click", () => {
    page--;
    render();
  });
  on(get("next"), "click", () => {
    page++;
    render();
  });
  on(get("retry"), "click", () => update());
  on(form, "submit", (event) => {
    event.preventDefault();
    if (field.disabled || form.hidden) return;
    const name = field.value.normalize("NFC").trim().replace(/ +/g, " ");
    if (
      !/^[\p{L}\p{M}\p{N} .'’_-]{1,18}$/u.test(name) ||
      !/[\p{L}\p{N}]/u.test(name)
    ) {
      note.textContent = ui.invalidName;
      field.focus();
      return;
    }
    lastName = name;
    try {
      sessionStorage.setItem(nameKey, name);
    } catch {
      /* Memory only. */
    }
    update({ name, score, run });
  });
  signal.addEventListener("abort", cancel, { once: true });
  return { open, back, close: cancel };
}
