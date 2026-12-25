import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { FileStorage } from '@openazan/core';

const URL_LIFETIME_SECONDS = 15 * 60;

export interface S3Settings {
  readonly endpoint: string;
  readonly region: string;
  readonly bucket: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
}

/**
 * Hands out short-lived links to files in a private bucket. Works with any store that speaks
 * the S3 protocol, such as Cloudflare R2, Amazon S3 or MinIO.
 */
export class S3FileStorage implements FileStorage {
  readonly #client: S3Client;
  readonly #bucket: string;

  constructor({ endpoint, region, bucket, accessKeyId, secretAccessKey }: S3Settings) {
    this.#client = new S3Client({
      endpoint,
      region,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
    });
    this.#bucket = bucket;
  }

  urlFor(fileKey: string): Promise<string> {
    const object = new GetObjectCommand({ Bucket: this.#bucket, Key: fileKey });
    return getSignedUrl(this.#client, object, { expiresIn: URL_LIFETIME_SECONDS });
  }
}
