import { Link } from 'react-router-dom'

export function PublicInfoLinks() {
  return (
    <nav aria-label="Information and policies" className="flex flex-wrap justify-center gap-x-4 gap-y-2 px-3 py-3 text-xs text-nh-text-muted">
      <Link className="underline focus-visible:outline" to="/about">About us</Link>
      <Link className="underline focus-visible:outline" to="/contact">Contact us</Link>
      <Link className="underline focus-visible:outline" to="/terms">Terms and conditions</Link>
      <Link className="underline focus-visible:outline" to="/privacy">Privacy</Link>
    </nav>
  )
}
