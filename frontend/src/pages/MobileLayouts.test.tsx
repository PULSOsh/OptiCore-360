import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PageHeader } from '../components/PageChrome';

describe('mobile layout primitives', () => {
  it('keeps header actions at the mobile touch target size', () => {
    render(
      <PageHeader
        title="Agenda"
        actions={<button type="button">Criar compromisso</button>}
      />,
    );

    expect(screen.getByRole('button', { name: 'Criar compromisso' }).parentElement).toHaveClass(
      '[&>button]:min-h-11',
    );
  });
});
