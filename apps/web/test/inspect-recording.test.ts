import { describe, expect, it } from 'vitest';
import { silentMp3 } from '../e2e/support/silent-mp3.ts';
import {
  inspectRecording,
  UnsuitableRecordingError,
} from '../src/admin/publishing/inspect-recording.ts';

describe('inspectRecording', () => {
  it('measures a recording an Echo can play', async () => {
    expect(await inspectRecording(silentMp3(200))).toEqual({ length: '3:20' });
  });

  it.each([
    ['too short', silentMp3(4), 'lasts 4 seconds'],
    ['too long', silentMp3(720), 'lasts 12 minutes'],
    ['not audio', Buffer.from('hello, this is a text file'), 'MP3'],
    ['empty', Buffer.alloc(0), 'MP3'],
  ])('refuses a file that is %s, and says why', async (_, file, reason) => {
    const inspecting = inspectRecording(file);

    await expect(inspecting).rejects.toThrow(UnsuitableRecordingError);
    await expect(inspecting).rejects.toThrow(reason);
  });
});
