import BackToTop from '@/components/ui/BackToTop';

/**
 * The home page's floating chrome, which is now one thing: the back-to-top
 * button. This wrapper is a Server Component and adds no JS of its own.
 *
 * The command palette and the keyboard-shortcuts panel used to be mounted
 * here with fixed triggers in the bottom-left corner, where they covered the
 * page's own text. Their triggers now sit in the navigation bar and the
 * footer, and each of those mounts its own island.
 *
 * It used to mount an intro curtain, an ambient orb field, a film-grain layer,
 * a cursor comet, a tap ripple, a section rail and a second progress bar. All
 * of that sat between the visitor and the content, so it is gone.
 */
export default function PageChrome() {
  return (
    <>
      <BackToTop />
    </>
  );
}
