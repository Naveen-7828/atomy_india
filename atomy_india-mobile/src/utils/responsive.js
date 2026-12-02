import { useWindowDimensions } from 'react-native';

/**
 * Shared responsive layout hook for atomy_india-mobile.
 * Adapts dynamically on orientation changes, foldables, tablets, and web resize.
 */
export function useResponsiveLayout() {
  const { width, height } = useWindowDimensions();
  const isSmallPhone = width < 360;
  const isTablet = width >= 600;
  const isDesktopWeb = width >= 1024;
  const isLandscape = width > height;

  const gridColumns = width >= 960 ? 4 : width >= 600 ? 3 : 2;
  const gridItemWidth =
    gridColumns === 4 ? '23.8%' : gridColumns === 3 ? '32%' : '48.5%';

  const horizontalPadding = isSmallPhone ? 12 : 16;
  const twoColCardWidth = Math.floor((width - horizontalPadding * 2 - 12) / 2);
  const gridCardWidth =
    gridColumns === 2
      ? twoColCardWidth
      : Math.floor((width - horizontalPadding * 2 - (gridColumns - 1) * 12) / gridColumns);

  const carouselCardWidth = isTablet ? 196 : isSmallPhone ? 152 : 172;
  const modalMaxHeight = Math.round(height * 0.88);

  return {
    width,
    height,
    isSmallPhone,
    isTablet,
    isDesktopWeb,
    isLandscape,
    gridColumns,
    gridItemWidth,
    gridCardWidth,
    twoColCardWidth,
    carouselCardWidth,
    modalMaxHeight,
  };
}
