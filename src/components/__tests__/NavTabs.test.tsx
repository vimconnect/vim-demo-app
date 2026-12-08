import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NARROW_HUB_MAX_PX, NavTabs, VIEW_TABS_ID } from '../NavTabs';

describe('NavTabs', () => {
  let clientWidth = 800;

  beforeEach(() => {
    clientWidth = 800;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        callback: ResizeObserverCallback;
        constructor(cb: ResizeObserverCallback) {
          this.callback = cb;
        }
        observe(target: Element) {
          Object.defineProperty(target, 'clientWidth', {
            configurable: true,
            get: () => clientWidth,
          });
          this.callback([], this as unknown as ResizeObserver);
        }
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls onNavigate when a tab is clicked and wires aria-controls on the active tab', () => {
    const onNavigate = vi.fn();
    render(<NavTabs view="main" onNavigate={onNavigate} />);
    const home = screen.getByRole('tab', { name: 'Home' });
    expect(home).toHaveAttribute('aria-selected', 'true');
    expect(home).toHaveAttribute('aria-controls', `${VIEW_TABS_ID}-panel-main`);
    expect(home).toHaveAttribute('data-expanded');

    fireEvent.click(screen.getByRole('tab', { name: 'Docs' }));
    expect(onNavigate).toHaveBeenCalledWith('docs');
  });

  it('drops expanded on every tab when the hub is narrow (pick-one)', () => {
    clientWidth = NARROW_HUB_MAX_PX;
    render(<NavTabs view="docs" onNavigate={() => {}} />);
    const docs = screen.getByRole('tab', { name: 'Docs' });
    expect(docs).toHaveAttribute('aria-selected', 'true');
    expect(docs).not.toHaveAttribute('data-expanded');
    expect(docs).toHaveAttribute('data-selected');
    expect(screen.getByRole('tab', { name: 'Home' })).not.toHaveAttribute('data-expanded');
  });
});
