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
let context,
  master,
  muted = false,
  volume = 0.7;
const recordings = {};
export const audio = {
  running: () => context?.state === "running",
  async start() {
    if (context) return context.resume();
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(context.destination);
    const noise = context.createBuffer(
        1,
        context.sampleRate * 3,
        context.sampleRate,
      ),
      samples = noise.getChannelData(0);
    let level = 0;
    for (let i = 0; i < samples.length; i++) {
      level = (level + 0.03 * (Math.random() * 2 - 1)) / 1.03;
      samples[i] = level * 4;
    }
    this.rumble = this.loop(noise, 420);
    this.drillHum = this.loop(noise, 1500);
    await Promise.all(
      names.map(async (name) => {
        try {
          recordings[name] = await context.decodeAudioData(
            await (await fetch(`./sounds/${name}.mp3`)).arrayBuffer(),
          );
        } catch {
          /* a missing sound is just silent */
        }
      }),
    );
  },
  loop(buffer, cutoff) {
    const source = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { gain, filter, source };
  },
  play(name, loudness = 1, rate = 1) {
    if (!context || !recordings[name]) return;
    const source = context.createBufferSource(),
      gain = context.createGain();
    source.buffer = recordings[name];
    source.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
    gain.gain.value = loudness;
    source.connect(gain).connect(master);
    source.start();
  },
  engine(loudness, pitch = 1) {
    if (!this.rumble) return;
    this.rumble.gain.gain.setTargetAtTime(loudness, context.currentTime, 0.08);
    this.rumble.filter.frequency.setTargetAtTime(
      250 + 700 * pitch,
      context.currentTime,
      0.1,
    );
  },
  drill(loudness) {
    if (!this.drillHum) return;
    this.drillHum.gain.gain.setTargetAtTime(
      loudness,
      context.currentTime,
      0.04,
    );
  },
  set(newVolume) {
    volume = newVolume;
    if (master) master.gain.value = newVolume;
  },
};
