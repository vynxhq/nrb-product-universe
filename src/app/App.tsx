import { Suspense, lazy, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { DraftNotice, Footer, Header } from '../components/Layout'
import HomePage from '../pages/HomePage'
import ProductPage from '../pages/ProductPage'
import FamilyPage from '../pages/FamilyPage'

/**
 * Every other page is loaded as its own file, when it is opened. A visitor who reads one product page
 * does not download the configurator, the decoder or the reference tools. The pages above are the ones
 * the catalogue's own links lead to most, so they come with the first file.
 */
const CataloguePage = lazy(() => import('../pages/CataloguePage'))
const ModelsPage = lazy(() => import('../pages/ModelsPage'))
const ConfiguratorPage = lazy(() => import('../pages/ConfiguratorPage'))
const DecoderPage = lazy(() => import('../pages/DecoderPage'))
const FindPage = lazy(() => import('../pages/FindPage'))
const ReferencePage = lazy(() => import('../pages/ReferencePage'))
const RequestPage = lazy(() => import('../pages/RequestPage'))
const ReviewPage = lazy(() => import('../pages/ReviewPage'))
const NotFoundPage = lazy(() => import('../pages/StatusPages').then((m) => ({ default: m.NotFoundPage })))
const OfflinePage = lazy(() => import('../pages/StatusPages').then((m) => ({ default: m.OfflinePage })))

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
        {/*
          A page that was drawn at build time is already on screen while its file loads: nothing is shown
          in its place (an empty fallback), and it becomes interactive the moment the file arrives.
        */}
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/catalogue" element={<CataloguePage />} />
            <Route path="/3d" element={<ModelsPage />} />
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
        </Suspense>
      </ErrorBoundary>
      <Footer />
    </>
  )
}
