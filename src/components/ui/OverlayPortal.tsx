'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const subscribeToNothing = () => () => {};
const onClient = () => true;
const onServer = () => false;

/**
 * Renders a full-screen overlay as a child of <body>, wherever its owner is
 * mounted.
 *
 * The command palette's trigger lives in the navigation bar and the shortcut
 * panel's in the footer, and each dialog is declared beside its trigger. Both
 * hosts would trap a `position: fixed` child: the scrolled navigation bar has
 * a backdrop-filter, which makes it the containing block for fixed
 * descendants (the dialog would be laid out inside a 65px bar), and each host
 * is its own stacking context, so a dialog's z-index would only count against
 * its siblings. Under <body> neither applies.
 *
 * The server renders nothing here and the first client render agrees with it
 * (`useSyncExternalStore`'s server snapshot), so this cannot cause a
 * hydration mismatch; an overlay only opens after hydration anyway.
 */
export default function OverlayPortal({ children }: { children: ReactNode }) {
  const isClient = useSyncExternalStore(subscribeToNothing, onClient, onServer);
  return isClient ? createPortal(children, document.body) : null;
}
