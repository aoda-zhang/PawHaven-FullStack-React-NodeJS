import { useEffect, useRef, useState } from 'react';

import type { CompressImageOptions } from '../../utils/image/compressImage.js';

import type { PreviewItem } from './defaults.js';
import {
  acceptedFiles as collectAccepted,
  checkIncoming,
  firstProblem,
  processFiles,
  type CheckedFile,
  type Problem,
} from './fileProcessing.js';
import { useFilePreviews } from './useFilePreviews.js';

interface UseFileSelectionOptions {
  files: File[];
  onChange: (files: File[]) => void;
  max: number;
  maxSizeBytes: number;
  maxOriginalSizeBytes?: number;
  compress: CompressImageOptions | false;
  acceptedTypes: readonly string[];
  tooManyMessage: string;
  problemMessages: Record<Problem, string>;
  onProcessingChange?: (processing: boolean) => void;
}

interface FileSelection {
  previews: PreviewItem[];
  processing: boolean;
  localError: string;
  addFiles: (incoming: File[]) => Promise<void>;
  removeFile: (id: number) => void;
}

export const useFileSelection = ({
  files,
  onChange,
  max,
  maxSizeBytes,
  maxOriginalSizeBytes,
  compress,
  acceptedTypes,
  tooManyMessage,
  problemMessages,
  onProcessingChange,
}: UseFileSelectionOptions): FileSelection => {
  const [localError, setLocalError] = useState('');
  const [processing, setProcessing] = useState(false);
  const filesRef = useRef(files);
  const pendingRef = useRef<File[]>([]);
  const processingRef = useRef(false);
  const previews = useFilePreviews(files);

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  const addFiles = async (incoming: File[]): Promise<void> => {
    if (incoming.length === 0) return;

    if (processingRef.current) {
      if (
        filesRef.current.length + pendingRef.current.length + incoming.length >
        max
      ) {
        setLocalError(tooManyMessage);
        return;
      }
      pendingRef.current = [...pendingRef.current, ...incoming];
      return;
    }

    setLocalError('');

    if (filesRef.current.length + incoming.length > max) {
      setLocalError(tooManyMessage);
      return;
    }

    const checked = checkIncoming(incoming, {
      acceptedTypes,
      maxOriginalSizeBytes,
    });
    const candidates = checked.flatMap((result) =>
      result.problem === null ? [result.file] : [],
    );

    processingRef.current = true;

    let processed: CheckedFile[] = [];
    try {
      setProcessing(true);
      onProcessingChange?.(true);
      processed = await processFiles(candidates, { compress, maxSizeBytes });
    } finally {
      processingRef.current = false;
      setProcessing(false);
      onProcessingChange?.(false);
    }

    const outcomes = [
      ...checked.filter((result) => result.problem !== null),
      ...processed,
    ];
    const problem = firstProblem(outcomes);
    if (problem) {
      setLocalError(problemMessages[problem]);
    }

    const accepted = collectAccepted(outcomes);
    if (accepted.length > 0) {
      const next = [...filesRef.current, ...accepted];
      filesRef.current = next;
      onChange(next);
    }

    if (pendingRef.current.length > 0) {
      const queued = pendingRef.current;
      pendingRef.current = [];
      await addFiles(queued);
    }
  };

  const removeFile = (id: number): void => {
    setLocalError('');
    const next = previews.flatMap((item) =>
      item.id === id ? [] : [item.file],
    );
    filesRef.current = next;
    onChange(next);
  };

  return { previews, processing, localError, addFiles, removeFile };
};
