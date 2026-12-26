import type { IconNode } from 'lucide';
import { iconSvg } from '../../utils/iconSvg';

/** ícone Lucide inline; herda a cor do texto */
export function Icon({ node, size = '1em', className = '' }: { node: IconNode; size?: string; className?: string }) {
  return (
    <span
      className={`ico-wrap ${className}`}
      style={{ display: 'inline-flex' }}
      dangerouslySetInnerHTML={{ __html: iconSvg(node, size) }}
    />
  );
}
