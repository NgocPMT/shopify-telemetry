import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App.tsx';

describe('App', () => {
  it('renders the starter heading and increments the counter on click', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: 'Get started' }),
    ).toBeInTheDocument();

    const button = screen.getByRole('button', { name: 'Count is 0' });
    fireEvent.click(button);

    expect(
      screen.getByRole('button', { name: 'Count is 1' }),
    ).toBeInTheDocument();
  });
});
