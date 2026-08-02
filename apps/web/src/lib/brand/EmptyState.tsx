import type { ReactNode } from 'react';

type Props = {
  illustration: string;
  title: string;
  description?: string;
  action?: ReactNode;
};

export function EmptyState({ illustration, title, description, action }: Props) {
  return (
    <div className="empty-state-block">
      <img src={`/illustrations/${illustration}.svg`} alt="" aria-hidden="true" className="empty-state-illustration" />
      <h3 className="empty-state-title">{title}</h3>
      {description && <p className="empty-state-description">{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}
