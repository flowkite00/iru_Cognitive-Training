import { RouterProvider } from '@tanstack/react-router'

import './styles/layout.css'
import './styles/pages.css'
import './styles/game-shell.css'
import './styles/responsive.css'
import { router } from './router'

export default function App() {
  return <RouterProvider router={router} />
}
