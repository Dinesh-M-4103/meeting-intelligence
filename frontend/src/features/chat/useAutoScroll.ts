import { useEffect, useRef } from 'react'

/** Returns a ref for an element at the end of a list; scrolls it into view whenever `trigger` changes. */
export function useAutoScroll(trigger: number) {
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [trigger])
  return endRef
}
