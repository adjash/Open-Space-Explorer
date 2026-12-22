// Short CC0 recordings for actions, and a synthesised rumble for engines and drills.
const names = [
  "dig1",
  "dig2",
  "step",
  "stone1",
  "stone2",
  "clank",
  "pop",
  "pop2",
  "sell",
  "buy",
  "click",
  "hover",
  "goal",
  "milestone",
  "nope",
  "hammer",
  "fit",
  "confetti",
  "cheer",
  "boom",
  "ignite",
  "chute",
  "splash",
  "space",
  "whoosh",
  "bell",
];
let ctx,
  master,
  muted = false,
  volume = 0.7;
const buf = {};
export const audio = {
  running: () => ctx?.state === "running",
  async start() {
    if (ctx) return ctx.resume();
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(ctx.destination);
    const n = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      d = n.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      b = (b + 0.03 * (Math.random() * 2 - 1)) / 1.03;
      d[i] = b * 4;
    }
    this.rum = this.loop(n, 420);
    this.hum = this.loop(n, 1500);
    await Promise.all(
      names.map(async (k) => {
        try {
          buf[k] = await ctx.decodeAudioData(
            await (await fetch(`./sounds/${k}.mp3`)).arrayBuffer(),
          );
        } catch {
          /* a missing sound is just silent */
        }
      }),
    );
  },
  loop(b, f) {
    const s = ctx.createBufferSource(),
      q = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = b;
    s.loop = true;
    q.type = "lowpass";
    q.frequency.value = f;
    g.gain.value = 0;
    s.connect(q).connect(g).connect(master);
    s.start();
    return { g, q, s };
  },
  play(k, vol = 1, rate = 1) {
    if (!ctx || !buf[k]) return;
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = buf[k];
    s.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
    g.gain.value = vol;
    s.connect(g).connect(master);
    s.start();
  },
  engine(v, pitch = 1) {
    if (!this.rum) return;
    this.rum.g.gain.setTargetAtTime(v, ctx.currentTime, 0.08);
    this.rum.q.frequency.setTargetAtTime(
      250 + 700 * pitch,
      ctx.currentTime,
      0.1,
    );
  },
  drill(v) {
    if (!this.hum) return;
    this.hum.g.gain.setTargetAtTime(v, ctx.currentTime, 0.04);
  },
  set(v) {
    volume = v;
    if (master) master.gain.value = v;
  },
};
