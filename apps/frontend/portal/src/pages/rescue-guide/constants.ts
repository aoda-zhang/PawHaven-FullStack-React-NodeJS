import type { GuideSlug } from '@pawhaven/shared/types';
import {
  Baby,
  BookOpen,
  Camera,
  Droplets,
  HeartPulse,
  PhoneCall,
  Search,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';

interface RescueGuidePresentation {
  icon: LucideIcon;
}

export const rescueGuideDefaultIcon = BookOpen;

export const rescueGuidePresentations: Record<string, RescueGuidePresentation> =
  {
    rescueGuide: {
      icon: BookOpen,
    },
    firstAid: {
      icon: HeartPulse,
    },
    kittenCare: {
      icon: Baby,
    },
    injuryResponse: {
      icon: ShieldAlert,
    },
  };

export interface RescueGuideCatalogEntry {
  slug: GuideSlug;
  fileName: string;
  titleKey: string;
  descriptionKey: string;
}

export const rescueGuideCatalog: RescueGuideCatalogEntry[] = [
  {
    slug: 'rescueGuide',
    fileName: 'PawHaven-Rescue-Basics',
    titleKey: 'rescueGuide.documents.rescueGuide.title',
    descriptionKey: 'rescueGuide.documents.rescueGuide.description',
  },
  {
    slug: 'firstAid',
    fileName: 'PawHaven-First-Aid-Reference',
    titleKey: 'rescueGuide.documents.firstAid.title',
    descriptionKey: 'rescueGuide.documents.firstAid.description',
  },
  {
    slug: 'kittenCare',
    fileName: 'PawHaven-Orphaned-Baby-Care',
    titleKey: 'rescueGuide.documents.kittenCare.title',
    descriptionKey: 'rescueGuide.documents.kittenCare.description',
  },
  {
    slug: 'injuryResponse',
    fileName: 'PawHaven-Injury-Field-Response',
    titleKey: 'rescueGuide.documents.injuryResponse.title',
    descriptionKey: 'rescueGuide.documents.injuryResponse.description',
  },
];

export const rescueStepIcons: LucideIcon[] = [
  Search,
  ShieldCheck,
  Droplets,
  PhoneCall,
  Camera,
];
