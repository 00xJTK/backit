/**
 * The request clock, in one place.
 *
 * Components must not call `Date.now()` themselves: React's purity rule cannot tell a
 * Server Component that renders once per request from a client component that re-renders,
 * and a label that silently moves on every render is exactly the bug BK-25 exists to fix.
 * A route that has awaited `connection()` reads the clock here once and passes the value
 * down as a prop, so every label in that render is computed from the same instant.
 */

export function requestNow(): number {
  return Date.now();
}
