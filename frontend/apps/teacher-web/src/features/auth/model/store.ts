import { create } from 'zustand';

import type { AuthSession } from '../types';

type AuthSessionState = {
  authenticate: (session: AuthSession) => void;
  logout: () => void;
  session: AuthSession | null;
};

export const useAuthSessionStore = create<AuthSessionState>((set) => ({
  authenticate: (session) => set({ session }),
  logout: () => set({ session: null }),
  session: null,
}));
