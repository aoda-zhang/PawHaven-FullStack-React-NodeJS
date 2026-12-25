import { downloadGuidePdf } from '@/modules/guide';

import {
  rescueGuideCatalog,
  rescueGuidePresentations,
  rescueGuideDefaultIcon,
} from '../constants';
import type { RescueGuideDownloadItem } from '../types';

import { GuideDownloadCard } from './GuideDownloadCard';

export const RescueGuideDownloads = () => {
  const items: RescueGuideDownloadItem[] = rescueGuideCatalog.map((doc) => {
    const presentation = rescueGuidePresentations[doc.slug];
    return {
      slug: doc.slug,
      fileName: doc.fileName,
      icon: presentation?.icon ?? rescueGuideDefaultIcon,
      titleKey: doc.titleKey,
      descriptionKey: doc.descriptionKey,
    };
  });

  return (
    <div className="grid auto-rows-fr grid-cols-1 gap-4 md:grid-cols-2">
      {items.map((item) => (
        <GuideDownloadCard
          key={item.slug}
          item={item}
          downloadPdf={downloadGuidePdf}
        />
      ))}
    </div>
  );
};
