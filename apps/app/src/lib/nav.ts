import type { ImperativeRouter } from 'expo-router';

/** Back to the tabs without stacking a second copy of them. */
export function goHome(router: Pick<ImperativeRouter, 'canDismiss' | 'dismissAll' | 'replace'>) {
  if (router.canDismiss()) router.dismissAll();
  else router.replace('/');
}
