const homeRoot = ['home'] as const;

export const homeQueryKeys = {
  all: () => homeRoot,
  content: () => [...homeRoot, 'content'] as const,
};
