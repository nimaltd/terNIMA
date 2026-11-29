// What the timeline at the top of the Live view draws: which task ran when,
// sampled through the probe or traced over SWO, and the interrupts, with the
// watched variables over the same time. It is kept while the tab records,
// and can be saved to a file and opened again later.

import type { Sample } from "./modbus.svelte";
import type { Kernel, RtosSnapshot } from "./rtos";

/** What sampling saw since it last told, as the session sends it. */
export type RtosRunning = {
  /**
   * The whole ms since 1970 the times count from: 0 for samples, timed in ms
   * since 1970 themselves; a trace's keep their nanoseconds counted so.
   */
  base?: number;
  /** When each task was first seen running, in ms after `base`, with its control block's address; 0 where not known. */
  switches: [number, number][];
  /** When the last sample was taken, in ms after `base`: the task last seen ran until then. */
  until: number;
  /** How many samples these come from. */
  samples: number;
  /** Whether these are every switch, traced over SWO, not samples. */
  exact?: boolean;
};

/**
 * An exception an SWO tab traced: entered, left, or returned to, in ms after
 * the trace's base; or, as exception 0, a time when some of the trace was lost.
 */
export type TracedInterrupt = { at: number; number: number; event: "entered" | "exited" | "returned" | "lost" };

/** The core's exceptions by number; 16 and on are the IRQs. */
const EXCEPTIONS: Record<number, string> = {
  1: "Reset",
  2: "NMI",
  3: "HardFault",
  4: "MemManage",
  5: "BusFault",
  6: "UsageFault",
  7: "SecureFault",
  11: "SVCall",
  12: "DebugMon",
  14: "PendSV",
  15: "SysTick",
};

/** An exception's name: PendSV, SysTick, or IRQ 50 for exception 66. */
export function exceptionName(number: number): string {
  return EXCEPTIONS[number] ?? (number >= 16 ? `IRQ ${number - 16}` : `Exception ${number}`);
}

/** When an exception ran: entered to left, oldest first. */
type Runs = { starts: number[]; ends: number[] };

/**
 * In the switches, where the chip was halted, by Pause. The pause takes no
 * time in the timeline, as none passed for the chip: what ran after it goes
 * on from where it began, and `pauses` keeps how long it was.
 */
export const HALTED = 1;

/** A pause: where it is in the timeline, and how long the chip was halted, in ms; null while it still is. */
export type Pause = { at: number; length: number | null };

/** The most switches kept: the oldest go first. Hours of a busy RTOS. */
export const SWITCHES_MAX = 2_000_000;

/**
 * Runs that do not overlap, in order, as a lane draws them from `from` to `to`
 * with `gap` of time a pixel: those less than a pixel apart come as one stretch,
 * from the first one's start to the last one's end. Where each stretch ends is
 * found by binary search, not run by run, so a lane of a million runs costs
 * about as much as its pixels.
 */
export function stretches(
  count: number,
  startOf: (index: number) => number,
  endOf: (index: number) => number,
  from: number,
  to: number,
  gap: number,
  each: (start: number, end: number) => void,
): void {
  // The first run that ends after `from`: the runs end in order, as they start.
  let low = 0;
  let high = count;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (endOf(middle) <= from) low = middle + 1;
    else high = middle;
  }
  let index = low;
  while (index < count) {
    const start = startOf(index);
    if (start > to) break;
    let end = endOf(index);
    // Every run that starts within a pixel of where the stretch ends joins it: the last of them ends it. It
    // is found by galloping from here, steps doubling until one is past, then halving back: what it costs
    // goes with how many runs a pixel holds, not with how many there are.
    while (end <= to) {
      const reach = end + gap;
      let step = 1;
      while (index + step < count && startOf(index + step) <= reach) step *= 2;
      let after = index + (step >> 1) + 1;
      let past = Math.min(count, index + step);
      while (after < past) {
        const middle = (after + past) >> 1;
        if (startOf(middle) <= reach) after = middle + 1;
        else past = middle;
      }
      if (after - 1 <= index) break;
      index = after - 1;
      end = Math.max(end, endOf(index));
    }
    each(start, end);
    index++;
  }
}

/**
 * Which task ran when: switches, oldest first, each lasting until the next.
 * Its times are in ms after its origin, a whole ms since 1970: counted so,
 * they keep the nanoseconds a trace has, where ms since 1970 keep only a
 * quarter of a microsecond.
 */
export class Timeline {
  /** The whole ms since 1970 the times count from. */
  readonly origin: number;
  /** When each switch was, in ms after the origin. */
  times: number[] = [];
  /** The task that ran from then on: its control block's address; 0 where it is not known. */
  tasks: number[] = [];
  /** Until when the last task is known to have run. */
  until = 0;
  /** How many samples all this comes from. */
  samples = 0;
  /** About how many samples a second were taken lately. */
  rate = 0;
  /** Each task's name, by its address. */
  names = new Map<number, string>();
  /** The tasks in the order of their lanes: the kernel's, then others seen running. */
  order: number[] = [];
  kernel: Kernel | null = null;
  /** Whether the switches lately are every one, traced over SWO, not samples. */
  exact = false;
  /** Each exception's runs, by its number, when they were traced. */
  interrupts = new Map<number, Runs>();
  /** The interrupts' names in the firmware, by exception number: TIM7 for 66. */
  interruptNames = new Map<number, string>();
  /** Exceptions entered and not left yet, with when they were entered. */
  private entered = new Map<number, number>();
  /** How many exceptions there were lately, a second. */
  interruptRate = 0;
  /** Each pause, oldest first. */
  pauses: Pause[] = [];
  /** Whether what comes next is from a new connection, with a gap before it. */
  private broken = false;
  /** How many times the oldest switches were let go: the places of the runs below count from the new first. */
  private drops = 0;
  /** Where each task's runs are in the switches, by task: kept up as switches come, for drawing much time at once. */
  private places = new Map<number, number[]>();
  /** What `places` was found in, and how far. */
  private placed: { times: number[]; tasks: number[]; drops: number; length: number } = {
    times: [],
    tasks: [],
    drops: 0,
    length: 0,
  };

  constructor(origin = Math.floor(Date.now())) {
    this.origin = origin;
  }

  /**
   * Where a time the session tells, in ms after the origin, is in the
   * timeline: less each pause before it, and within a pause, where it began.
   */
  fold(at: number): number {
    let skipped = 0;
    for (const pause of this.pauses) {
      const from = pause.at + skipped;
      if (at < from) break;
      if (pause.length === null || at < from + pause.length) return pause.at;
      skipped += pause.length;
    }
    return at - skipped;
  }

  /** A time in the timeline as the clock had it, in ms after the origin: with each pause before it. */
  clock(at: number): number {
    let skipped = 0;
    for (const pause of this.pauses) {
      if (at <= pause.at || pause.length === null) break;
      skipped += pause.length;
    }
    return at + skipped;
  }

  /** Begins a pause where the chip was halted, and ends it where a task runs again. */
  private pausing(at: number, task: number): void {
    const open = this.pauses.at(-1);
    if (task === HALTED) {
      if (open?.length !== null) this.pauses.push({ at: this.fold(at), length: null });
    } else if (open && open.length === null) {
      open.length = Math.max(0, at - this.clock(open.at));
    }
  }

  /**
   * The session starts anew, as after the probe was unplugged: what ran
   * between what there is and what comes next is not known.
   */
  restart(): void {
    this.broken = this.times.length > 0;
  }

  /**
   * Adds what sampling saw. Within a session, the session marks where it
   * does not know what ran; a new connection leaves a gap. A pause takes no time.
   */
  add(running: RtosRunning): void {
    // The base and the origin are whole ms: told apart exactly, before the part of a ms is added.
    const shift = (running.base ?? 0) - this.origin;
    const before = this.times.length > 0 ? this.until : null;
    if (this.broken && running.switches.length > 0) {
      if (before !== null && this.tasks.at(-1) !== 0) this.push(before, 0);
      this.broken = false;
    }
    for (const [at, task] of running.switches) {
      this.pausing(shift + at, task);
      this.push(this.fold(shift + at), task);
    }
    const until = this.fold(shift + running.until);
    if (before !== null && until > before && running.samples > 0) {
      this.rate = (running.samples * 1000) / (until - before);
    }
    this.until = before === null ? until : Math.max(before, until);
    this.samples += running.samples;
    this.exact = running.exact === true;
    if (this.times.length > SWITCHES_MAX) {
      const drop = SWITCHES_MAX / 10;
      this.times.splice(0, drop);
      this.tasks.splice(0, drop);
      this.drops++;
    }
  }

  private push(at: number, task: number): void {
    if (this.tasks.at(-1) === task) return;
    // Times only go on, so they can be searched.
    this.times.push(Math.max(at, this.times.at(-1) ?? at));
    this.tasks.push(task);
    if (task > HALTED && !this.order.includes(task)) {
      this.order.push(task);
    }
  }

  /** Adds traced exceptions, timed in ms after `base`: each run from when it was entered to when it was left. */
  addInterrupts(interrupts: TracedInterrupt[], base = 0): void {
    const shift = base - this.origin;
    for (const { at: when, number, event } of interrupts) {
      // Lost with the trace, when those entered were left is not known; and
      // back in the thread, all were left, though SWO lost when.
      if (event === "lost" || (event === "returned" && number === 0)) {
        this.entered.clear();
        continue;
      }
      if (number === 0) continue;
      const at = this.fold(shift + when);
      if (event === "entered") {
        this.entered.set(number, at);
      } else if (event === "exited") {
        const start = this.entered.get(number);
        if (start === undefined) continue;
        this.entered.delete(number);
        let runs = this.interrupts.get(number);
        if (!runs) {
          runs = { starts: [], ends: [] };
          this.interrupts.set(number, runs);
        }
        runs.starts.push(start);
        runs.ends.push(at);
        if (runs.starts.length > SWITCHES_MAX / 4) {
          runs.starts.splice(0, SWITCHES_MAX / 40);
          runs.ends.splice(0, SWITCHES_MAX / 40);
        }
      }
    }
    const first = interrupts[0];
    const last = interrupts.at(-1);
    if (first && last && last.at > first.at) {
      this.interruptRate = (interrupts.filter((item) => item.event === "entered").length * 1000) / (last.at - first.at);
    }
  }

  /** The exceptions traced, in their numbers' order. */
  get interruptOrder(): number[] {
    return [...this.interrupts.keys()].sort((a, b) => a - b);
  }

  /** Each run of an exception that overlaps from..to. */
  interruptRuns(number: number, from: number, to: number, each: (start: number, end: number) => void): void {
    const runs = this.interrupts.get(number);
    if (!runs) return;
    // The first run that ends after `from`: runs end in order, as they start.
    let low = 0;
    let high = runs.ends.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (runs.ends[middle] < from) low = middle + 1;
      else high = middle;
    }
    for (let index = low; index < runs.starts.length && runs.starts[index] <= to; index++) {
      each(runs.starts[index], runs.ends[index]);
    }
  }

  /**
   * Learns the tasks' names, and their order, from a read of them. A task
   * gone from the kernel's list where one of its name came, at an address
   * new to the timeline, is that one moved, as by firmware built anew with
   * more in RAM: what it ran goes in that one's lane.
   */
  learn(snapshot: RtosSnapshot): void {
    this.kernel = snapshot.kernel;
    if (snapshot.tasks.length === 0) return;
    const listed = new Set(snapshot.tasks.map((task) => task.address));
    const came = new Map<string, number>();
    for (const task of snapshot.tasks) {
      if (!this.names.has(task.address) && !came.has(task.name)) came.set(task.name, task.address);
    }
    const moved = new Map<number, number>();
    for (const [address, name] of this.names) {
      const now = came.get(name);
      if (now !== undefined && !listed.has(address)) moved.set(address, now);
    }
    if (moved.size > 0) {
      this.tasks = this.tasks.map((task) => moved.get(task) ?? task);
      for (const address of moved.keys()) this.names.delete(address);
    }
    for (const task of snapshot.tasks) {
      this.names.set(task.address, task.name);
    }
    this.order = [
      ...snapshot.tasks.map((task) => task.address),
      ...this.order.filter((task) => !listed.has(task) && !moved.has(task)),
    ];
  }

  /** A task's name, or its address when it was never read. */
  name(task: number): string {
    return this.names.get(task) ?? `0x${task.toString(16).padStart(8, "0")}`;
  }

  /** An exception's name: the firmware's for an IRQ, as TIM7, or else as the core has it. */
  interruptName(number: number): string {
    return this.interruptNames.get(number) ?? exceptionName(number);
  }

  /** The index of the last switch at or before a time: -1 before the first. */
  indexAt(at: number): number {
    let low = 0;
    let high = this.times.length - 1;
    let found = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (this.times[middle] <= at) {
        found = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return found;
  }

  /** The task running at a time, or null where it is not known, or the chip was halted. */
  taskAt(at: number): number | null {
    const index = this.indexAt(at);
    if (index < 0 || at > this.until) return null;
    const task = this.tasks[index];
    return task > HALTED ? task : null;
  }

  /** Each run that overlaps from..to: the task, and when it started and ended. */
  runs(from: number, to: number, each: (task: number, start: number, end: number) => void): void {
    this.spans(from, to, (task, start, end) => {
      if (task > HALTED) each(task, start, end);
    });
  }

  /**
   * Where a task ran from `from` to `to`, `gap` of time a pixel, as `stretches`
   * gives it: its runs less than a pixel apart as one. The task can be 0, for
   * where what ran is not known, or HALTED, for where the chip was halted.
   */
  taskStretches(task: number, from: number, to: number, gap: number, each: (start: number, end: number) => void): void {
    const places = this.placesOf(task);
    if (!places) return;
    const { times } = this;
    const last = times.length - 1;
    stretches(
      places.length,
      (index) => times[places[index]],
      (index) => (places[index] < last ? times[places[index] + 1] : this.until),
      from,
      to,
      gap,
      each,
    );
  }

  /** Where an exception ran from `from` to `to`, `gap` of time a pixel, as `stretches` gives it. */
  interruptStretches(number: number, from: number, to: number, gap: number, each: (start: number, end: number) => void): void {
    const runs = this.interrupts.get(number);
    if (!runs) return;
    const { starts, ends } = runs;
    stretches(
      starts.length,
      (index) => starts[index],
      (index) => ends[index],
      from,
      to,
      gap,
      each,
    );
  }

  /** The places of a task's runs in the switches, found again when they were replaced or let go, else kept up. */
  private placesOf(task: number): number[] | undefined {
    const placed = this.placed;
    if (placed.times !== this.times || placed.tasks !== this.tasks || placed.drops !== this.drops || placed.length > this.tasks.length) {
      this.places = new Map();
      this.placed = { times: this.times, tasks: this.tasks, drops: this.drops, length: 0 };
    }
    const { tasks } = this;
    for (let index = this.placed.length; index < tasks.length; index++) {
      const list = this.places.get(tasks[index]);
      if (list) list.push(index);
      else this.places.set(tasks[index], [index]);
    }
    this.placed.length = tasks.length;
    return this.places.get(task);
  }

  /** Each time what ran is not known that overlaps from..to, as when the trace was lost: when from, and until when. */
  unknowns(from: number, to: number, each: (start: number, end: number) => void): void {
    this.spans(from, to, (task, start, end) => {
      if (task === 0) each(start, end);
    });
  }

  /** Each time the chip was halted that overlaps from..to: when from, and until when. */
  halts(from: number, to: number, each: (start: number, end: number) => void): void {
    this.spans(from, to, (task, start, end) => {
      if (task === HALTED) each(start, end);
    });
  }

  private spans(from: number, to: number, each: (task: number, start: number, end: number) => void): void {
    for (let index = Math.max(0, this.indexAt(from)); index < this.times.length; index++) {
      const start = this.times[index];
      if (start > to) break;
      const end = index + 1 < this.times.length ? this.times[index + 1] : this.until;
      if (end > from) each(this.tasks[index], start, end);
    }
  }

  /** The first time anything is known, or null when nothing is. */
  get since(): number | null {
    return this.times.length > 0 ? this.times[0] : null;
  }

  /**
   * Forgets what ran. The pauses stay: the variables, which are kept, are
   * drawn by them, and one going on goes on.
   */
  clear(): void {
    this.times = [];
    this.tasks = [];
    this.until = 0;
    this.samples = 0;
    this.rate = 0;
    this.interrupts = new Map();
    this.entered = new Map();
    this.interruptRate = 0;
  }
}

/** The index of the first sample at or after a time. */
export function sampleAt(samples: Sample[], at: number): number {
  let low = 0;
  let high = samples.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (samples[middle].at < at) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}

/** What a timeline file holds. */
export type TimelineFile = {
  format: typeof FORMAT;
  /** 2 counts every time from `origin`; 1 had them all in ms since 1970. */
  version: 1 | 2;
  /** The tab it was recorded in. */
  name: string;
  /** The whole ms since 1970 the times count from. */
  origin?: number;
  kernel: Kernel | null;
  names: [number, string][];
  order: number[];
  times: number[];
  tasks: number[];
  until: number;
  samples: number;
  /** Whether the switches were traced, every one, rather than sampled. */
  exact?: boolean;
  /** Each exception traced: its number, and when each of its runs started and ended. */
  interrupts?: [number, number[], number[]][];
  /** The interrupts' names in the firmware, by exception number. */
  interruptNames?: [number, string][];
  /** The watched variables, each with its own times and values. */
  variables: { name: string; times: number[]; values: number[] }[];
  /** Each pause, where it is in the timeline and how long the chip was halted: the clock's time after it. */
  pauses?: [number, number][];
};

const FORMAT = "terNIMA timeline";

/** A timeline as a file's text: JSON, with times in ms after its origin. */
export function timelineText(name: string, timeline: Timeline, samples: Sample[], series: string[]): string {
  const variables = series.map((series) => ({ name: series, times: [] as number[], values: [] as number[] }));
  const index = new Map(series.map((name, at) => [name, at]));
  for (const sample of samples) {
    for (const [series, value] of sample.values) {
      const variable = variables[index.get(series) ?? -1];
      if (variable) {
        variable.times.push(sample.at - timeline.origin);
        variable.values.push(value);
      }
    }
  }
  const file: TimelineFile = {
    format: FORMAT,
    version: 2,
    name,
    origin: timeline.origin,
    kernel: timeline.kernel,
    names: [...timeline.names],
    order: timeline.order,
    times: timeline.times,
    tasks: timeline.tasks,
    until: timeline.until,
    samples: timeline.samples,
    exact: timeline.exact,
    interrupts: [...timeline.interrupts].map(([number, runs]) => [number, runs.starts, runs.ends]),
    interruptNames: [...timeline.interruptNames],
    variables,
    pauses: timeline.pauses.map(({ at, length }) => [at, length ?? 0]),
  };
  return JSON.stringify(file);
}

/** A timeline read back from a file's text, with its variables as samples. Throws for another kind of file. */
export function readTimeline(text: string): { name: string; timeline: Timeline; samples: Sample[]; series: string[] } {
  let file: Partial<TimelineFile>;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("This is not a timeline saved by terNIMA.");
  }
  if (file?.format !== FORMAT || !Array.isArray(file.times) || !Array.isArray(file.tasks)) {
    throw new Error("This is not a timeline saved by terNIMA.");
  }
  if (file.times.length !== file.tasks.length) {
    throw new Error("This timeline is broken: its times and tasks do not match.");
  }
  const variables = file.variables ?? [];
  // A file of version 1 has its times in ms since 1970: they count from its first whole ms here.
  const counted = file.version !== 1 && typeof file.origin === "number";
  const origin = counted ? (file.origin as number) : Math.floor(file.times[0] ?? variables[0]?.times[0] ?? 0);
  const shift = counted ? 0 : -origin;
  const moved = (times: number[]) => (shift === 0 ? times : times.map((at) => at + shift));
  const timeline = new Timeline(origin);
  timeline.times = moved(file.times);
  timeline.tasks = file.tasks;
  timeline.until = (file.until ?? file.times.at(-1) ?? 0) + shift;
  timeline.samples = file.samples ?? 0;
  timeline.kernel = file.kernel ?? null;
  timeline.names = new Map(file.names ?? []);
  timeline.order = file.order ?? [...new Set(file.tasks.filter((task) => task > HALTED))];
  timeline.exact = file.exact === true;
  for (const [number, starts, ends] of file.interrupts ?? []) {
    if (Array.isArray(starts) && Array.isArray(ends) && starts.length === ends.length) {
      timeline.interrupts.set(number, { starts: moved(starts), ends: moved(ends) });
    }
  }
  timeline.interruptNames = new Map(file.interruptNames ?? []);
  timeline.pauses = (file.pauses ?? []).map(([at, length]) => ({ at, length }));
  // The samples keep ms since 1970, as a tab's own.
  const samples: Sample[] = [];
  for (const variable of variables) {
    variable.times.forEach((at, index) => {
      samples.push({ n: 0, at: counted ? origin + at : at, ok: true, values: [[variable.name, variable.values[index]]] });
    });
  }
  samples.sort((a, b) => a.at - b.at);
  samples.forEach((sample, index) => (sample.n = index));
  return { name: file.name ?? "", timeline, samples, series: variables.map((variable) => variable.name) };
}
