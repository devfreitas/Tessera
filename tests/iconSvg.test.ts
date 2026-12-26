import { ArrowRight } from 'lucide';
import { describe, expect, it } from 'vitest';
import { iconSvg } from '../src/utils/iconSvg';

describe('iconSvg', () => {
  it('renders the child SVG elements from a Lucide icon node', () => {
    expect(iconSvg(ArrowRight)).toContain('<path d="M5 12h14"/>');
    expect(iconSvg(ArrowRight)).toContain('<path d="m12 5 7 7-7 7"/>');
  });
});
