import type { ReactNode } from 'react';

/** Centred card for sign in required, not found, error and no access states. */
export function GateCard(props: {
  title: ReactNode;
  eyebrow?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  alert?: boolean;
}) {
  return (
    <div className="container page">
      <div className="card gate" role={props.alert ? 'alert' : undefined}>
        {props.eyebrow && <p className="small muted">{props.eyebrow}</p>}
        <h1>{props.title}</h1>
        {props.children}
        {props.actions && <div className="actions">{props.actions}</div>}
      </div>
    </div>
  );
}
