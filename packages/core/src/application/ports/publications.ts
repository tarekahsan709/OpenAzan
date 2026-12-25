import type { PublishedRecording, RecordingKind } from '../../domain/recording.ts';
import type { PublishedPolicy, TimingPolicy } from '../../domain/timing-policy.ts';

/** What the admins have published last. */
export interface PolicyRepository {
  current(): Promise<PublishedPolicy | undefined>;
  publish(policy: TimingPolicy, at: Date): Promise<void>;
}

export interface RecordingRepository {
  current(kind: RecordingKind): Promise<PublishedRecording | undefined>;
  publish(recording: PublishedRecording, at: Date): Promise<void>;
  withdraw(kind: RecordingKind): Promise<void>;
}
