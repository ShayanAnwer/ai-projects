import { Link } from 'react-router'
import { PageHeader } from '../components/shell/Shell'

export function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <div className="panel empty">
        <p>There's nothing at this address.</p>
        <Link to="/">Go to the dashboard</Link>
      </div>
    </>
  )
}
