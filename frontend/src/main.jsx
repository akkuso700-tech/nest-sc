import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { QueryClientProvider } from '@tanstack/react-query'
import App from './App.jsx'
import { queryClient } from './lib/queryClient.js'
import { bindQueryCacheToAuth } from './lib/queryAuthSync.js'
import { useAuthStore } from './store/useAuthStore.ts'
import { AuthProvider } from './store/AuthContext.jsx'
import { ThemeProvider } from './store/ThemeContext.jsx'
import { UploadManagerProvider } from './features/uploads/UploadManagerContext.jsx'
import { LoginPromptProvider } from './components/auth/LoginPromptProvider.jsx'
import AppErrorBoundary from './components/common/AppErrorBoundary.jsx'
import './i18n/index.js'
import './index.css'
import { startWebVitalsReporting } from './lib/webVitalsReporter.js'
import {
  installGlobalErrorReporting,
  reportClientError,
} from './lib/clientErrorReporter.js'

startWebVitalsReporting()
bindQueryCacheToAuth(useAuthStore, queryClient)

const rootElement = document.getElementById('root')
const root = createRoot(rootElement)

installGlobalErrorReporting({
  onFatalBootstrapError: (error) => {
    reportClientError(error, { kind: 'bootstrap' })
  },
})

root.render(
  <StrictMode>
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <HelmetProvider>
          <ThemeProvider>
            <AuthProvider>
              <UploadManagerProvider>
                <BrowserRouter>
                  <LoginPromptProvider>
                    <App />
                  </LoginPromptProvider>
                </BrowserRouter>
              </UploadManagerProvider>
            </AuthProvider>
          </ThemeProvider>
        </HelmetProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  </StrictMode>,
)

