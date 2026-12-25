/** One frame of silence: MPEG-1 Layer 3, 128 kbps, 44.1 kHz. */
const FRAME_HEADER = [0xff, 0xfb, 0x90, 0x64];
const FRAME_BYTES = 417;
const FRAME_SECONDS = 1152 / 44_100;

/** Makes a valid recording, so that no real one has to be in the repository. */
export function silentMp3(seconds: number): Buffer {
  const frame = Buffer.alloc(FRAME_BYTES);
  frame.set(FRAME_HEADER);
  return Buffer.concat(Array<Buffer>(Math.ceil(seconds / FRAME_SECONDS)).fill(frame));
}
