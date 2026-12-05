import type { ComponentChildren } from 'preact';

export function PageHeader({ kicker, title, children }: { kicker?: string; title: string; children?: ComponentChildren }) {
  return (
    <header class="page-header">
      {kicker && <p class="kicker">{kicker}</p>}
      <h1>{title}</h1>
      {children && <p class="lede">{children}</p>}
    </header>
  );
}
