import { Outlet } from '@tanstack/react-router'

export function RootLayout() {
  return (
    <main className="app-shell">
      <div className="tablet-frame">
        <Outlet />
      </div>
    </main>
  )
}
