import { useSyncExternalStore } from 'react';
import type { Gym } from './actions';
import type { Derived } from './selectors';
import type { SyncEngine, SyncState } from './sync';

/** Re-renders when the data changed and returns the derived view. */
export function useDerived(gym: Gym): Derived {
  useSyncExternalStore(gym.store.subscribe, () => gym.store.version, () => gym.store.version);
  return gym.d;
}

export function useSyncState(sync: SyncEngine): SyncState {
  return useSyncExternalStore(sync.subscribe, () => sync.state, () => sync.state);
}
