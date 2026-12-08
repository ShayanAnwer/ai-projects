import { Route, Routes } from 'react-router'
import { FormsProvider } from './components/forms/FormsContext'
import { Shell } from './components/shell/Shell'
import { ContactPage } from './routes/ContactPage'
import { Contacts } from './routes/Contacts'
import { Dashboard } from './routes/Dashboard'
import { DealPage } from './routes/DealPage'
import { Deals } from './routes/Deals'
import { NotFound } from './routes/NotFound'
import { OrganizationPage } from './routes/OrganizationPage'
import { Organizations } from './routes/Organizations'
import { Pipeline } from './routes/Pipeline'

export function App() {
  return (
    <FormsProvider>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="organizations" element={<Organizations />} />
          <Route path="organizations/:id" element={<OrganizationPage />} />
          <Route path="contacts" element={<Contacts />} />
          <Route path="contacts/:id" element={<ContactPage />} />
          <Route path="deals" element={<Deals />} />
          <Route path="deals/:id" element={<DealPage />} />
          <Route path="pipeline" element={<Pipeline />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </FormsProvider>
  )
}
