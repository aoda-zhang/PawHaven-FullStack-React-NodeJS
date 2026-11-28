import { Inject, Injectable } from '@nestjs/common';
import {
  InternalJwtKind,
  type InternalJwt,
} from '@pawhaven/backend-core/types';
import type { UploadedFile } from '@pawhaven/shared/types';

import { FILE_STORAGE, type FileStorage } from './fileStorage.js';
import { ImageNormalizer } from './imageNormalizer.js';
import { createStorageKey, resolveContentType } from './uploadPolicy.js';
import { UploadRateLimiter } from './uploadRateLimiter.js';

const NORMALIZE_CONCURRENCY = 2;

const mapWithConcurrency = async <T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> => {
  const results: R[] = [];
  const workerCount = Math.min(limit, items.length);

  const runFrom = async (start: number): Promise<void> => {
    if (start >= items.length) return;
    results[start] = await worker(items[start]);
    await runFrom(start + limit);
  };

  await Promise.all(
    Array.from({ length: workerCount }, (_, workerIndex) =>
      runFrom(workerIndex),
    ),
  );

  return results;
};

@Injectable()
export class FilesService {
  constructor(
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    private readonly rateLimiter: UploadRateLimiter,
    private readonly imageNormalizer: ImageNormalizer,
  ) {}

  async upload(
    files: Express.Multer.File[],
    claims: InternalJwt,
    folder?: string,
  ): Promise<UploadedFile[]> {
    const batch = Array.isArray(files) ? files : [];
    const totalBytes = batch.reduce((sum, file) => sum + file.size, 0);
    if (claims.kind === InternalJwtKind.AUTHENTICATED) {
      this.rateLimiter.consume(claims.sub, totalBytes);
    }

    return mapWithConcurrency(batch, NORMALIZE_CONCURRENCY, async (file) => {
      const contentType = resolveContentType(file);
      const normalized = await this.imageNormalizer.normalize(
        file.buffer,
        contentType,
      );

      return this.storage.put(
        createStorageKey(folder, normalized.extension),
        normalized.buffer,
        normalized.contentType,
      );
    });
  }
}
