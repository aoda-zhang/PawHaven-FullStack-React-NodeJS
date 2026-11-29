import type { ReactNode } from 'react';
import { useRef, useState } from 'react';

import { Button } from '../button/Button';

export interface FileDownloadButtonProps {
  fileFetchRequest: () => Promise<Blob>;
  fileName?: string;
  onSuccess?: (blob: Blob) => void;
  onError?: (error: unknown) => void;
  disabled?: boolean;
  children?: ReactNode;
}

export const FileDownloadButton = ({
  fileFetchRequest,
  fileName,
  onSuccess,
  onError,
  disabled = false,
  children,
}: FileDownloadButtonProps) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const downloadRequestId = useRef(0);

  const handleDownload = async () => {
    if (!fileFetchRequest || disabled) return;

    downloadRequestId.current += 1;
    const requestId = downloadRequestId.current;
    let objectUrl: string | undefined;

    try {
      setIsDownloading(true);

      const blob = await fileFetchRequest();

      objectUrl = window.URL.createObjectURL(blob);

      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      if (fileName) {
        anchor.download = fileName;
      }
      anchor.hidden = true;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      onSuccess?.(blob);
    } catch (error) {
      onError?.(error);
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);

      setIsDownloading((wasDownloading) =>
        downloadRequestId.current === requestId ? false : wasDownloading,
      );
    }
  };

  return (
    <Button
      onClick={handleDownload}
      disabled={disabled || isDownloading}
      loading={isDownloading}
    >
      <span>{children}</span>
    </Button>
  );
};
