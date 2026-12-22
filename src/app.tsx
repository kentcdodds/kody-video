import { BackupDropOverlay } from './components/backup-drop-overlay'
import { Router } from './router'
import { HomePage } from './pages/home-page'

import { ProjectPage } from './pages/project-page'
import { UnlockedPage } from './pages/unlocked-page'
import { AboutPage } from './pages/about-page'
import { PrivacyPage } from './pages/privacy-page'
import { TermsPage } from './pages/terms-page'
import { ReceivePage } from './pages/receive-page'

export function App() {
  return () => (
    <div className="app-shell">
      <Router
        routes={{
          '/': () => <HomePage />,
          '/project/:projectId': (params) => (
            <ProjectPage projectId={params.projectId ?? ''} />
          ),
          '/unlocked': () => <UnlockedPage />,
          '/unlocked/:code': (params) => <UnlockedPage code={params.code ?? ''} />,
          '/about': () => <AboutPage />,
          '/privacy': () => <PrivacyPage />,
          '/terms': () => <TermsPage />,
          '/receive': () => <ReceivePage />,
          '/receive/:code': (params) => <ReceivePage code={params.code ?? ''} />,
        }}
      />
      <BackupDropOverlay />
    </div>
  )
}
