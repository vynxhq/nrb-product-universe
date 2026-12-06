import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { DraftNotice, Footer, Header } from '../components/Layout'
import CataloguePage from '../pages/CataloguePage'
import ConfiguratorPage from '../pages/ConfiguratorPage'
import DecoderPage from '../pages/DecoderPage'
import FamilyPage from '../pages/FamilyPage'
import FindPage from '../pages/FindPage'
import HomePage from '../pages/HomePage'
import ProductPage from '../pages/ProductPage'
import ReferencePage from '../pages/ReferencePage'
import RequestPage from '../pages/RequestPage'
import ReviewPage from '../pages/ReviewPage'
import { NotFoundPage, OfflinePage } from '../pages/StatusPages'

/** Goes to the top of a new page after a client-side navigation, without animation. */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}

export function App() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <ScrollToTop />
      <DraftNotice />
      <Header />
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalogue" element={<CataloguePage />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/families/:slug" element={<FamilyPage />} />
          <Route path="/decoder" element={<DecoderPage />} />
          <Route path="/configure" element={<ConfiguratorPage />} />
          <Route path="/request" element={<RequestPage />} />
          <Route path="/reference" element={<ReferencePage />} />
          <Route path="/find" element={<FindPage />} />
          <Route path="/review" element={<ReviewPage />} />
          <Route path="/offline" element={<OfflinePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </ErrorBoundary>
      <Footer />
    </>
  )
}
