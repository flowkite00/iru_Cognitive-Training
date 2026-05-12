import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { authApi } from '../api';
import type { AuthSession } from '../types';

type AuthSessionState = {
  authenticate: (session: AuthSession) => void;
  isRestoring: boolean;
  logout: () => void;
  restoreSession: () => Promise<void>;
  session: AuthSession | null;
};

export const useAuthSessionStore = create<AuthSessionState>()(
  persist(
    (set, get) => ({
      authenticate: (session) => set({ isRestoring: false, session }),
      isRestoring: true,
      logout: () => set({ isRestoring: false, session: null }),
      restoreSession: async () => {
        const session = get().session;

        if (!session?.accessToken) {
          set({ isRestoring: false, session: null });
          return;
        }

        try {
          set({ session: await authApi.me(session) });
        } catch {
          set({ session: null });
        } finally {
          set({ isRestoring: false });
        }
      },
      session: null,
    }),
    {
      name: 'teacher-web-auth-session',
      partialize: (state) => ({ session: state.session }),
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
