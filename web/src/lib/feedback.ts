import type { Verdict } from "./api";

let audio: AudioContext | undefined;

/** Two short filtered noise bursts, like a mechanical shutter. */
export function shutterSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    for (const at of [0, 0.07]) {
      const len = Math.round(audio.sampleRate * 0.035);
      const buf = audio.createBuffer(1, len, audio.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      const src = audio.createBufferSource();
      const band = audio.createBiquadFilter();
      const gain = audio.createGain();
      src.buffer = buf;
      band.type = "bandpass";
      band.frequency.value = at ? 1800 : 3200;
      gain.gain.value = 0.7;
      src.connect(band).connect(gain).connect(audio.destination);
      src.start(audio.currentTime + at);
    }
  } catch {
    /* sound is optional */
  }
}

export function vibrateFor(v: Verdict) {
  navigator.vibrate?.(v === "PASS" ? 60 : v === "FAIL" ? 700 : [120, 80, 120]);
}
