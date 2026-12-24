// Keeps the time between frames even, which feels smoother than a rate that jumps about.
// A 120 Hz screen that only gets some frames in time shows them for 8 ms, then 17 ms, then 8 ms again.
// When that keeps happening, every second refresh is skipped, so each frame lasts the same 17 ms.

const WINDOW = 90; // screen refreshes to look at before deciding
const FAST_SCREEN = 12; // ms between refreshes: anything quicker than about 83 Hz
const TOO_MANY_LATE = 0.12;

export class Pacer {
  constructor() {
    this.reset();
  }
  reset() {
    this.halved = false;
    this.unevenWindows = 0;
    this.intervals = [];
    this.lastRefresh = this.lastFrame = null;
  }
  // Call on every screen refresh. True means "leave the last picture up this time".
  skip(now) {
    const interval = now - (this.lastRefresh ?? now);
    this.lastRefresh = now;
    if (this.halved) {
      if (now - this.lastFrame < this.refreshTime * 1.6) return true;
    } else if (interval > 0 && interval < 200) this.watch(interval);
    this.lastFrame = now;
    return false;
  }
  watch(interval) {
    this.intervals.push(interval);
    if (this.intervals.length < WINDOW) return;
    const sorted = this.intervals.sort((a, b) => a - b),
      refreshTime = sorted[Math.floor(WINDOW / 5)],
      late = sorted.filter((time) => time > refreshTime * 1.5).length / WINDOW;
    this.intervals = [];
    this.unevenWindows =
      refreshTime < FAST_SCREEN && late > TOO_MANY_LATE
        ? this.unevenWindows + 1
        : 0;
    if (this.unevenWindows < 2) return;
    this.refreshTime = refreshTime;
    this.halved = true;
  }
}
