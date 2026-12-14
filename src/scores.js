import { batchSize } from "./replay.js";
import { ui } from "./ui.js";
const pageSize = 5;
const nameKey = "nun-of-duty.player";
let endpoint;

async function service(signal) {
  const options = { signal, cache: "no-store", credentials: "omit" };
  if (!endpoint) {
    const config = await fetch("./score-service.json", options);
    if (!config.ok) throw Error("Missing score service");
    endpoint = (await config.json()).url;
  }
  return options;
}

export async function startSession() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const options = await service(controller.signal);
    const response = await fetch(endpoint + "/session", options);
    if (!response.ok) return null;
    const { token, seed } = await response.json();
    return typeof token === "string" &&
      token &&
      Number.isInteger(seed) &&
      seed > 0
      ? { token, seed }
      : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function loadBoard(entry, signal) {
  const options = await service(signal);
  async function request(data) {
    const response = await fetch(
      endpoint,
      data
        ? {
            ...options,
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
        : options,
    );
    if (!response.ok) throw Error(String(response.status));
    return response.json();
  }
  if (!entry) return request();
  const { name, score, events, mode } = entry;
  let token = entry.token;
  const size = batchSize * 3;
  for (let i = 0; i < events.length; i += size) {
    const block = btoa(String.fromCharCode(...events.slice(i, i + size)));
    if (i + size >= events.length)
      return request({ token, events: block, name, score, mode });
    const next = await request({ token, events: block, more: true });
    token = next.token;
  }
  throw Error("422");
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
    status = get("board-status"),
    filters = get("score-filters");
  filters.setAttribute("aria-label", ui.scoreFilter);
  let lastName = "",
    page = 0,
    entries = [],
    rank = 0,
    modeRank = 0,
    mode,
    filter,
    ready = false,
    score,
    session,
    events,
    request,
    timer;
  try {
    lastName = sessionStorage.getItem(nameKey) || "";
  } catch {
    /* Memory only. */
  }

  function render(reveal = false) {
    const all = filter === "all";
    const visible = all
      ? entries
      : entries.filter((row) => row.mode === filter);
    const mine = entries[rank - 1];
    const position = all ? rank : filter === mode ? modeRank : 0;
    if (reveal && position) page = Math.floor((position - 1) / pageSize);
    if (ready) status.textContent = visible.length ? "" : ui.empty;
    if (mine) {
      const saved = mine.score > score ? ui.savedBest : ui.saved;
      note.textContent = all
        ? saved(rank, ui.all, mine.score)
        : saved(modeRank, ui[mode], mine.score);
    }
    for (const button of filters.children)
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.mode === filter),
      );
    const pages = Math.max(1, Math.ceil(visible.length / pageSize));
    page = Math.max(0, Math.min(page, pages - 1));
    const start = page * pageSize;
    list.replaceChildren();
    for (const [index, row] of visible
      .slice(start, start + pageSize)
      .entries()) {
      const place = start + index + 1;
      const li = document.createElement("li");
      if (row === mine) li.className = "mine";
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
      li.append(position, name);
      if (all) {
        const control = document.createElement("small");
        control.textContent = ui[row.mode];
        li.append(control);
      }
      li.append(date, points);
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
    if (!entry) {
      if (rank) note.textContent = "";
      ready = false;
      entries = [];
      rank = modeRank = 0;
      render();
    }
    if (!ready) status.textContent = ui.loading;
    if (entry) {
      field.disabled = save.disabled = true;
      note.textContent = ui.saving;
    }
    try {
      const data = await loadBoard(entry, current.signal);
      if (request !== current) return;
      entries = data.entries;
      ready = true;
      rank = data.rank || 0;
      modeRank = data.modeRank || 0;
      if (entry) {
        if (!rank) note.textContent = ui.outside;
        form.classList.add("done");
      }
      render(!!entry);
      // An open board must also drop expired entries, even if no one plays.
      if (data.refreshAfter !== null)
        timer = setTimeout(
          () => update(),
          Math.min(2147483647, Math.max(250, data.refreshAfter)),
        );
    } catch (error) {
      if (request !== current) return;
      if (entry) {
        const rejected = ["409", "413", "422"].includes(error.message);
        field.disabled = save.disabled = rejected;
        note.textContent = rejected
          ? ui.unverified
          : error.message === "400"
            ? ui.invalidName
            : ui.failed;
      }
      if (!ready) {
        status.textContent = ui.unavailable;
        get("retry").hidden = false;
      }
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
      filter = mode;
      page = 0;
      update();
    } else cancel();
  }
  function open(ended, game, control) {
    // The saved control belongs to this run, independently of the viewed filter.
    mode = control;
    score = game.s.score;
    toggle.hidden = ended;
    form.hidden = !ended;
    if (ended) {
      ({ session, events } = game);
      field.value = lastName;
      field.disabled = save.disabled = !session;
      note.textContent = session ? "" : ui.unranked;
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
  for (const button of filters.children)
    on(button, "click", () => {
      if (filter === button.dataset.mode) return;
      filter = button.dataset.mode;
      page = 0;
      render();
    });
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
    update({ name, score, mode, token: session.token, events });
  });
  signal.addEventListener("abort", cancel, { once: true });
  return { open, back, close: cancel };
}
