import { useEffect, useRef } from 'react'

// Going back from Stripe restores the page exactly as it was left: button disabled, "Redirecting …".
export function useBackFromCheckout(reset: () => void) {
  const latest = useRef(reset)
  useEffect(() => { latest.current = reset })
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => { if (event.persisted) latest.current() }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])
}
