import { fireEvent, screen } from '@testing-library/react';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../../src/App.tsx';

describe('App entry integration', () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(async () => {
    await act(async () => {
      root?.unmount();
    });
    container?.remove();
    root = null;
    container = null;
  });

  it('mounts the application into #root and handles interactive state updates', async () => {
    container = document.createElement('div');
    container.id = 'root';
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <StrictMode>
          <App />
        </StrictMode>,
      );
    });

    expect(
      screen.getByRole('heading', { name: 'Get started' }),
    ).toBeInTheDocument();

    const counterButton = screen.getByRole('button', { name: 'Count is 0' });
    await act(async () => {
      fireEvent.click(counterButton);
    });

    expect(
      screen.getByRole('button', { name: 'Count is 1' }),
    ).toBeInTheDocument();
  });
});
