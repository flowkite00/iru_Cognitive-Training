import { useCallback, useMemo, useState } from 'react';

export function useImageLoadGate(requiredImageIds: readonly string[]) {
  const [loadedImageIds, setLoadedImageIds] = useState<ReadonlySet<string>>(() => new Set());
  const areImagesReady = useMemo(
    () => requiredImageIds.every((imageId) => loadedImageIds.has(imageId)),
    [loadedImageIds, requiredImageIds],
  );

  const markImageLoaded = useCallback((imageId: string) => {
    setLoadedImageIds((currentImageIds) => {
      if (currentImageIds.has(imageId)) {
        return currentImageIds;
      }

      const nextImageIds = new Set(currentImageIds);
      nextImageIds.add(imageId);
      return nextImageIds;
    });
  }, []);

  return {
    areImagesReady,
    markImageLoaded,
  };
}
