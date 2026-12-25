import { GetObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { RecordingStore } from '../../application/ports.ts';
import type { Recording } from '../../domain/recording.ts';

const URL_LIFETIME_SECONDS = 15 * 60;

/** Keeps recordings private and hands out short-lived links to them. */
export class S3RecordingStore implements RecordingStore {
  readonly #client: S3Client;
  readonly #bucket: string;

  constructor(client: S3Client, bucket: string) {
    this.#client = client;
    this.#bucket = bucket;
  }

  urlFor(recording: Recording): Promise<string> {
    const object = new GetObjectCommand({
      Bucket: this.#bucket,
      Key: `${recording}.mp3`,
    });
    return getSignedUrl(this.#client, object, { expiresIn: URL_LIFETIME_SECONDS });
  }
}
