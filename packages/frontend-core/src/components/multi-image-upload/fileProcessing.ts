import {
  compressImage,
  type CompressImageOptions,
} from '../../utils/image/compressImage.js';

const COMPRESSION_CONCURRENCY = 2;

export type Problem = 'format' | 'original' | 'compression' | 'size';

export interface CheckedFile {
  file: File;
  problem: Problem | null;
}

interface CheckIncomingOptions {
  acceptedTypes: readonly string[];
  maxOriginalSizeBytes?: number;
}

interface ProcessFilesOptions {
  compress: CompressImageOptions | false;
  maxSizeBytes: number;
}

export const checkIncoming = (
  incoming: File[],
  { acceptedTypes, maxOriginalSizeBytes }: CheckIncomingOptions,
): CheckedFile[] => {
  const acceptedTypeSet = new Set(acceptedTypes);

  return incoming.map((file) => {
    if (!acceptedTypeSet.has(file.type)) {
      return { file, problem: 'format' };
    }
    if (
      maxOriginalSizeBytes !== undefined &&
      file.size > maxOriginalSizeBytes
    ) {
      return { file, problem: 'original' };
    }
    return { file, problem: null };
  });
};

const runWithConcurrency = async <T, R>(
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

const processFile = async (
  file: File,
  { compress, maxSizeBytes }: ProcessFilesOptions,
): Promise<CheckedFile> => {
  if (compress === false) {
    return { file, problem: file.size > maxSizeBytes ? 'size' : null };
  }

  try {
    const compressedFile = await compressImage(file, compress);
    return {
      file: compressedFile,
      problem: compressedFile.size > maxSizeBytes ? 'size' : null,
    };
  } catch {
    return { file, problem: 'compression' };
  }
};

export const processFiles = async (
  files: File[],
  options: ProcessFilesOptions,
): Promise<CheckedFile[]> =>
  runWithConcurrency(files, COMPRESSION_CONCURRENCY, (file) =>
    processFile(file, options),
  );

export const firstProblem = (results: CheckedFile[]): Problem | null =>
  results.find((result) => result.problem !== null)?.problem ?? null;

export const acceptedFiles = (results: CheckedFile[]): File[] => {
  const accepted: File[] = [];
  results.forEach((result) => {
    if (result.problem === null) {
      accepted.push(result.file);
    }
  });
  return accepted;
};
