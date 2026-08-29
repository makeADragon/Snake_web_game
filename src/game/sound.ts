/* 초경량 WebAudio 신스 SFX — 외부 음원 없이 절차적으로 생성 */

let ctx: AudioContext | null = null;
let muted = false;

function ac(): AudioContext | null {
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  slideTo?: number,
  delay = 0
) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  } catch {
    /* ignore audio errors */
  }
}

export const sfx = {
  setMuted(m: boolean) {
    muted = m;
  },
  eat() {
    tone(520, 0.08, "square", 0.15, 780);
    tone(1040, 0.07, "square", 0.07, 1300, 0.035);
  },
  bonus() {
    [660, 880, 1320].forEach((f, i) => tone(f, 0.09, "triangle", 0.16, undefined, i * 0.06));
  },
  die() {
    tone(300, 0.42, "sawtooth", 0.17, 58);
    tone(150, 0.5, "square", 0.09, 40, 0.06);
  },
  start() {
    [440, 660, 880].forEach((f, i) => tone(f, 0.08, "square", 0.11, undefined, i * 0.055));
  },
  pause() {
    tone(520, 0.07, "square", 0.1, 380);
  },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.13, "triangle", 0.15, undefined, i * 0.09));
  },
  click() {
    tone(720, 0.045, "square", 0.07);
  },
};
