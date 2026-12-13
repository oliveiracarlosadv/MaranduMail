import { createContext, useContext } from 'react';

/** Abre novamente a apresentação inicial. */
export const OnboardingContext = createContext<() => void>(() => {});

export function useReplayOnboarding(): () => void {
  return useContext(OnboardingContext);
}
