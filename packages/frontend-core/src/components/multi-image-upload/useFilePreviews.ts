import { useEffect, useRef, useState } from 'react';

import type { PreviewItem } from './defaults.js';

export const useFilePreviews = (files: File[]): PreviewItem[] => {
  const [previews, setPreviews] = useState<PreviewItem[]>([]);
  const idByFileRef = useRef(new WeakMap<File, number>());
  const nextIdRef = useRef(0);

  useEffect(() => {
    const idByFile = idByFileRef.current;
    const revokeFns: Array<() => void> = [];

    const next = files.map((file) => {
      let id = idByFile.get(file);
      if (id === undefined) {
        nextIdRef.current += 1;
        id = nextIdRef.current;
        idByFile.set(file, id);
      }
      let url = '';
      try {
        const objectUrl = URL.createObjectURL(file);
        revokeFns.push(() => URL.revokeObjectURL(objectUrl));
        url = objectUrl;
      } catch {
        url = '';
      }
      return { id, file, url };
    });

    setPreviews(() => next);

    return () => {
      revokeFns.forEach((revoke) => revoke());
    };
  }, [files]);

  return previews;
};
