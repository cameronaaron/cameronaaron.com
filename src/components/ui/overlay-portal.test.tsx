import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import OverlayPortal from '@/components/ui/OverlayPortal';

describe('OverlayPortal — a dialog escapes whatever mounts its trigger', () => {
  it('renders nothing on the server, so the static HTML carries no overlay markup', () => {
    expect(renderToString(<OverlayPortal><p>dialog</p></OverlayPortal>)).toBe('');
  });

  it('renders its children under <body>, outside the host element', () => {
    // The host stands in for the navigation bar: fixed, with a
    // backdrop-filter, which would otherwise be the dialog's containing block.
    const { container, unmount } = render(
      <div className="fixed backdrop-blur-xl">
        <OverlayPortal><p id="portalled-dialog">dialog</p></OverlayPortal>
      </div>,
    );
    const dialog = document.getElementById('portalled-dialog');

    expect(dialog).not.toBeNull();
    expect(dialog!.parentElement).toBe(document.body);
    expect(container.contains(dialog)).toBe(false);

    unmount();
    expect(document.getElementById('portalled-dialog')).toBeNull();
  });
});
