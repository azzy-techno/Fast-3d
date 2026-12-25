import { effect } from "@preact/signals";
import { SCRIPT } from "./content/script";
import { arrived, autoplay, currentFloor, finale, flying, lang, liftPanel, liftPhase, mode, scene, sound, speaking, station } from "./state";

/**
 * The guide's voice. On a visitor's own walk he speaks at the thresholds and stays quiet in between; on the
 * hands-free tour he also has one line at every stop, and the tour waits for him to finish it.
 * He never talks over himself: a line for a place the visitor has left is dropped, not finished.
 *
 * The words and the direction are in src/content/script.ts. A recorded read is used where there is one
 * (public/voice/<language>/<line>.mp3, listed in public/voice/index.json); otherwise the best voice the browser
 * has. Nothing is fetched and nothing is said until sound is on.
 */

/** Pauses before he speaks, in milliseconds. */
const AFTER_DOORS = 900; // the lift doors are opening on a floor
const AT_DESK = 500; // the camera has come to rest at the reception desk
const AT_SELECTOR = 500; // the floor selector has appeared
const AT_STOP = 650; // the machine has begun to open
const FAREWELL = 6800; // the drone shot has pulled clear and the closing title is on screen
/** Quiet between two sentences of one line, in milliseconds: browser voices otherwise run them together. */
const BREATH = 240;

const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
const heard = new Set<string>(); // lines already said in this visit
const base = import.meta.env.BASE_URL + "voice/";
let recorded: Promise<Record<string, string[]>> | null = null;
let clip: HTMLAudioElement | null = null;
let timers: number[] = [];
let turn = 0; // goes up whenever he is told to stop, so that a late sentence knows it is stale
let liftPrompts = 0;
let prevPanel = false;
let prevFinale = "none";

/** The most natural voice on this device, then a man's voice, since the guide is a young man. */
function pickVoice(l: "en" | "ar") {
  const pool = (synth?.getVoices() ?? []).filter((v) => v.lang.toLowerCase().startsWith(l));
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural/i.test(v.name) ? 12 : 0) +
    (/enhanced|premium|siri/i.test(v.name) ? 9 : 0) +
    (/google/i.test(v.name) ? 6 : 0) +
    (/online/i.test(v.name) ? 3 : 0) +
    (/andrew|brian|ryan|thomas|christopher|roger|steffan|eric|guy|william|liam|daniel|oliver|arthur|hamed|shakir|fahed|taim|maged|tarik|naayf|\bmale\b/i.test(v.name) && !/female/i.test(v.name) ? 4 : 0) +
    (/andrew|brian|ryan|hamed/i.test(v.name) ? 2 : 0) +
    (/en-gb|ar-sa/i.test(v.lang) ? 1 : 0) -
    (/espeak|compact|albert|zarvox|bells|novelty|eloquence|desktop/i.test(v.name) ? 6 : 0);
  return pool.sort((a, b) => score(b) - score(a))[0] ?? null;
}

const done = (mine: number) => {
  if (mine === turn) speaking.value = false;
};

async function speak(key: string) {
  const line = SCRIPT[key];
  if (!line || !sound.peek()) return done(turn);
  const mine = turn;
  const l = lang.peek();
  recorded ??= fetch(base + "index.json").then(
    (r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? r.json() : {}),
    () => ({}),
  );
  const have = (await recorded)[l]?.includes(key);
  if (mine !== turn) return;
  if (have) {
    clip = new Audio(`${base}${l}/${key}.mp3`);
    clip.onended = clip.onerror = () => done(mine);
    void clip.play().catch(() => done(mine));
    return;
  }
  const voice = pickVoice(l);
  // no Arabic voice on this device: stay silent rather than mispronounce
  if (!synth || (l === "ar" && !voice)) return done(mine);
  const natural = !!voice && /natural|neural|online|google|enhanced|premium|siri/i.test(voice.name);
  const parts = line[l].match(/[^.!?؟]+[.!?؟]*/g)?.map((p) => p.trim()).filter(Boolean) ?? [line[l]];
  const next = (i: number) => {
    if (mine !== turn) return;
    if (i >= parts.length) return done(mine);
    const u = new SpeechSynthesisUtterance(parts[i]);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? (l === "ar" ? "ar-SA" : "en-GB");
    u.rate = natural ? 0.98 : 0.93;
    u.pitch = natural ? 1 : 1.05;
    // some browsers never report the end of a sentence
    const late = window.setTimeout(() => then(), 2500 + parts[i].length * 110);
    let over = false;
    const then = () => {
      if (over) return;
      over = true;
      clearTimeout(late);
      timers.push(window.setTimeout(() => next(i + 1), BREATH));
    };
    u.onend = then;
    u.onerror = then;
    synth.speak(u);
  };
  next(0);
}

/** Drop whatever he was saying or about to say. */
function hush() {
  turn++;
  timers.forEach((t) => clearTimeout(t));
  timers = [];
  synth?.cancel();
  clip?.pause();
  clip = null;
  speaking.value = false;
}

/** A line for a new place replaces anything still being said; `after` lets a short prompt wait its turn. */
function cue(key: string, delay: number, after = false) {
  if (after && speaking.peek()) return;
  hush();
  speaking.value = true;
  timers.push(window.setTimeout(() => void speak(key), delay));
}
const once = (key: string, delay: number) => {
  if (heard.has(key)) return false;
  heard.add(key);
  cue(key, delay);
  return true;
};

export function initVoice() {
  synth?.getVoices(); // some browsers only fill the list after the first request
  effect(() => {
    const on = sound.value && mode.value === "tour";
    const sc = scene.value;
    const phase = liftPhase.value;
    const st = station.value;
    const panel = liftPanel.value;
    const fin = finale.value;
    const here = arrived.value;
    const auto = autoplay.value;
    const up = flying.value;
    const panelOpened = panel && !prevPanel;
    const panelClosed = !panel && prevPanel;
    const fareStarted = fin === "farewell" && prevFinale !== "farewell";
    const fareEnded = fin !== "farewell" && prevFinale === "farewell";
    prevPanel = panel;
    prevFinale = fin;
    if (!on) {
      hush();
      return;
    }
    // the goodbye belongs to the end of the pull-out, not to the moment the camera leaves the roof
    if (fin === "farewell") {
      if (fareStarted) cue("farewell", FAREWELL);
      return;
    }
    if (fareEnded) hush();
    // the lift: a prompt when the selector appears; once a floor is chosen he stops talking
    if (panelOpened) cue("lift" + (liftPrompts === 0 ? 0 : 1 + ((liftPrompts - 1) % 3)), AT_SELECTOR, true);
    if (panelOpened) liftPrompts++;
    if (panelClosed || (phase !== "idle" && phase !== "opening")) hush();
    if (panel || up || (phase !== "idle" && phase !== "opening")) return;
    // reception: the one welcome, at the desk
    if (sc === "arrival") {
      if (!here || phase !== "idle") return;
      if (st === 2) once("reception", AT_DESK);
      else if (st === 3 && auto) once("auto", AT_DESK);
      return;
    }
    // a floor is introduced once, as its doors open
    if (once(sc, AFTER_DOORS)) return;
    const stop = currentFloor.peek()?.stations[st - 1];
    if (auto && here && stop) once(`${sc}.${stop.id}`, AT_STOP);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hush();
  });
}
