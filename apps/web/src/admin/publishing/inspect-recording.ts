import { parseBuffer } from 'music-metadata';

/** https://developer.amazon.com/docs/alexa/custom-skills/audioplayer-interface-reference.html */
const MIN_KBPS = 16;
const MAX_KBPS = 384;

/** Longer than any azan, so a longer file is most likely the wrong one. */
const MAX_MINUTES = 10;
const MIN_SECONDS = 10;

/** Says in plain words why a file can't be used as an azan. */
export class UnsuitableRecordingError extends Error {
  override readonly name = 'UnsuitableRecordingError';
}

/** Checks that an Echo can play the file, so a mistake shows here and not at prayer time. */
export async function inspectRecording(file: Uint8Array): Promise<{ length: string }> {
  const { format } = await parseBuffer(
    file,
    { mimeType: 'audio/mpeg' },
    { duration: true },
  ).catch(() => {
    throw new UnsuitableRecordingError(
      'This file can’t be read. Export it as an MP3 and try again.',
    );
  });
  const { codec = '', bitrate = 0, duration = 0 } = format;

  if (!codec.includes('Layer 3')) {
    throw new UnsuitableRecordingError(
      'This isn’t an MP3. Export it as an MP3 and try again.',
    );
  }
  const kbps = bitrate / 1000;
  if (kbps < MIN_KBPS || kbps > MAX_KBPS) {
    throw new UnsuitableRecordingError(
      `Echos play between ${MIN_KBPS} and ${MAX_KBPS} kbps, and this file has ${Math.round(kbps)}.`,
    );
  }
  if (duration < MIN_SECONDS || duration > MAX_MINUTES * 60) {
    throw new UnsuitableRecordingError(
      `An azan lasts between ${MIN_SECONDS} seconds and ${MAX_MINUTES} minutes, and this file lasts ${inWords(duration)}.`,
    );
  }
  return { length: toLength(duration) };
}

function inWords(seconds: number): string {
  return seconds < 60
    ? `${Math.round(seconds)} seconds`
    : `${Math.round(seconds / 60)} minutes`;
}

function toLength(seconds: number): string {
  const rounded = Math.round(seconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}
