import type { ImageSourcePropType } from 'react-native';
import roles from '../../../assets/visual/index.json';
import type { Role } from '../../types/game';

const catalogue = roles satisfies Record<Role, { slug: string }>;

// Metro registers the files at build time. A missing illustration keeps the neutral silhouette.
const illustrations = require.context('../../../assets/visual', true, /^\.\/roles\/[a-z-]+-(?:portrait|thumb)\.webp$/);
const bundledFiles = new Set(illustrations.keys());

export function roleIllustration(role: Role, variant: 'portrait' | 'thumb'): ImageSourcePropType | undefined {
  const file = `./roles/${catalogue[role]?.slug}-${variant}.webp`;
  return bundledFiles.has(file) ? illustrations(file) as ImageSourcePropType : undefined;
}
