import type { ReactNode } from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import Heading from '@theme/Heading';
import styles from './styles.module.css';

type FeatureItem = {
  label: string;
  title: string;
  description: string;
  linkLabel: string;
  to: string;
  tone: 'sage' | 'peach' | 'blue';
  outlined?: boolean;
};

const featureList: FeatureItem[] = [
  {
    label: '01 / Lightweight',
    title: 'A tiny core. A focused start.',
    description:
      'Build a button, a section, or an entire page. Keep the foundation small and modular.',
    linkLabel: 'Meet Merkur',
    to: '/docs/intro',
    tone: 'sage',
  },
  {
    label: '02 / Plugin composition',
    title: 'Only the pieces you need.',
    description:
      'Add routing, data fetching, events, and more. Compose existing plugins or create your own.',
    linkLabel: 'Explore plugins',
    to: '/docs/plugins',
    tone: 'peach',
  },
  {
    label: '03 / SSR ready',
    title: 'HTML first. Interaction follows.',
    description:
      'Render your widget on the server. Include its HTML, then hydrate in the browser.',
    linkLabel: 'See the SSR flow',
    to: '/docs/integration-with-app#hydrate-server-side-rendering-widget-mpa',
    tone: 'blue',
  },
  {
    label: '04 / Rendering freedom',
    title: 'Your view. Your choice.',
    description:
      'Use Preact, Svelte, µhtml, or vanilla JavaScript. Start with a template or add your own.',
    linkLabel: 'Choose your starting point',
    to: '/docs/getting-started',
    tone: 'sage',
    outlined: true,
  },
  {
    label: '05 / Existing-stack integration',
    title: 'Fit in. Skip the rewrite.',
    description:
      'Integrate with React, an SPA, or a server page. Your host can stay in PHP, Python, or Java.',
    linkLabel: 'Explore app integration',
    to: '/docs/integration-with-app',
    tone: 'peach',
    outlined: true,
  },
  {
    label: '06 / Custom elements',
    title: 'Your widget. An HTML element.',
    description:
      "Register a custom element with Shadow DOM. A client-side option when you don't need SSR.",
    linkLabel: 'Use a custom element',
    to: '/docs/register-custom-element',
    tone: 'blue',
    outlined: true,
  },
];

function Feature({
  label,
  title,
  description,
  linkLabel,
  to,
  tone,
  outlined,
}: FeatureItem) {
  return (
    <article
      className={clsx(styles.card, styles[tone], outlined && styles.outlined)}
    >
      <p className={styles.label}>{label}</p>
      <Heading as='h3'>{title}</Heading>
      <p className={styles.description}>{description}</p>
      <Link to={to}>
        {linkLabel} <span aria-hidden='true'>&#8594;</span>
      </Link>
    </article>
  );
}

export default function HomepageFeatures(): ReactNode {
  return (
    <section
      className={styles.features}
      aria-label='Merkur capabilities'
    >
      <div className={styles.heading}>
        <Heading as='h2' id='features'>
          Everything you need. Nothing you don&apos;t.
        </Heading>
        <p>Built from small, purposeful pieces.</p>
      </div>
      <div className={styles.grid}>
        {featureList.map((feature) => (
          <Feature key={feature.label} {...feature} />
        ))}
      </div>
    </section>
  );
}
