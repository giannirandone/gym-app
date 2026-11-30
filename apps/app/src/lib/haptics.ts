const vibrate = (p: number | number[]) => {
  try {
    (navigator as Navigator & { vibrate?: (p: number | number[]) => boolean }).vibrate?.(p);
  } catch {
    // not supported
  }
};
export const tap = () => undefined;
export const success = () => vibrate(30);
/** short buzz a few seconds before the rest ends */
export const pre = () => vibrate(80);
/** rest over */
export const alarm = () => vibrate([200, 100, 200]);
