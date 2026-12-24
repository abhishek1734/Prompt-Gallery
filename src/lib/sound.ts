"use client";

import { useEffect, useRef } from "react";

const SOUND_STORAGE_KEY = "sg-sound-enabled";

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let lastClickAt = 0;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.025));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
    // Enabled by default; users can mute anytime from Settings
    return saved !== "false";
  } catch {
    return true;
  }
}

export function setSoundEnabledStorage(enabled: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Subtle tactile hardware-like click (soft sine pop + micro filtered noise transient).
 */
export function playClickSound() {
  if (!isSoundEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastClickAt < 40) return;
  lastClickAt = nowMs;

  const ctx = getContext();
  if (!ctx || ctx.state !== "running") return;

  const t = ctx.currentTime;

  // Low-mid soft tap body
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(660, t);
  osc.frequency.exponentialRampToValueAtTime(185, t + 0.024);

  oscGain.gain.setValueAtTime(0.0001, t);
  oscGain.gain.linearRampToValueAtTime(0.085, t + 0.002);
  oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.03);

  // Tiny crisp surface tick
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(2600, t);
  filter.Q.setValueAtTime(2.2, t);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, t);
  noiseGain.gain.linearRampToValueAtTime(0.032, t + 0.0015);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.009);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(t);
  noise.stop(t + 0.012);
}

/**
 * Light, airy upward blip for menus, popovers, and dialogs opening.
 */
export function playMenuOpenSound() {
  if (!isSoundEnabled()) return;
  const ctx = getContext();
  if (!ctx || ctx.state !== "running") return;

  const t = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(290, t);
  osc.frequency.exponentialRampToValueAtTime(540, t + 0.072);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.075, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.088);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.095);

  const overtone = ctx.createOscillator();
  const overGain = ctx.createGain();
  overtone.type = "triangle";
  overtone.frequency.setValueAtTime(580, t);
  overtone.frequency.exponentialRampToValueAtTime(940, t + 0.05);

  overGain.gain.setValueAtTime(0.0001, t);
  overGain.gain.linearRampToValueAtTime(0.022, t + 0.005);
  overGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);

  overtone.connect(overGain);
  overGain.connect(ctx.destination);
  overtone.start(t);
  overtone.stop(t + 0.065);
}

/**
 * Quiet downward settle for menus, popovers, and dialogs closing.
 */
export function playMenuCloseSound() {
  if (!isSoundEnabled()) return;
  const ctx = getContext();
  if (!ctx || ctx.state !== "running") return;

  const t = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(420, t);
  osc.frequency.exponentialRampToValueAtTime(195, t + 0.062);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.058, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.074);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.08);
}

/**
 * Plays menu open/close cues whenever a boolean open state transitions.
 */
export function useMenuSound(open: boolean) {
  const prevOpenRef = useRef(open);

  useEffect(() => {
    const prev = prevOpenRef.current;
    prevOpenRef.current = open;
    if (prev === open) return;
    if (open) {
      playMenuOpenSound();
    } else {
      playMenuCloseSound();
    }
  }, [open]);
}
