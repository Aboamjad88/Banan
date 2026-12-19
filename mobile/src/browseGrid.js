// Native listing cards use measured available width, not intrinsic percentage sizing.
export const GRID_PADDING = 14;
export const GRID_GAP = 10;

/** @param {number} availableWidth @param {number} fontScale */
export function browseGrid(availableWidth, fontScale) {
  const usableWidth = Math.max(0, Math.floor(availableWidth) - GRID_PADDING * 2);
  const columns = usableWidth >= 284 && fontScale < 1.6 ? 2 : 1;
  const cardWidth = Math.max(0, Math.floor((usableWidth - GRID_GAP * (columns - 1)) / columns));
  return { columns, cardWidth };
}
