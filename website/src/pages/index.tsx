import type { ReactNode } from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Layout from '@theme/Layout';
import HomepageFeatures from '@site/src/components/HomepageFeatures';
import Heading from '@theme/Heading';

import styles from './index.module.css';

function CompositionDiagram() {
  return (
    <figure className={styles.composition}>
      <figcaption className={styles.diagramCaption}>
        Composition / Your widget
        <span className={styles.statusDot} aria-hidden='true' />
      </figcaption>
      <ul className={styles.ingredients}>
        <li className={clsx(styles.ingredient, styles.core)}>
          <img
            src={useBaseUrl('/img/merkur-logo.svg')}
            width='80'
            height='80'
            alt=''
          />
          <strong>Merkur core</strong>
          <p>Small. Focused. Yours.</p>
        </li>
        <li className={clsx(styles.ingredient, styles.renderer)}>
          <span className={styles.diagramLabel}>01 / Render</span>
          <strong>Choose a view.</strong>
          <ul className={styles.examples}>
            <li>Preact</li>
            <li>Svelte</li>
            <li>µhtml</li>
            <li>Vanilla</li>
          </ul>
        </li>
        <li className={clsx(styles.ingredient, styles.plugins)}>
          <span className={styles.diagramLabel}>02 / Extend</span>
          <strong>Add abilities.</strong>
          <ul className={styles.examples}>
            <li>HTTP client</li>
            <li>Router</li>
            <li>Your plugin</li>
          </ul>
        </li>
      </ul>
      <svg
        className={styles.connections}
        viewBox='0 0 600 44'
        preserveAspectRatio='none'
        aria-hidden='true'
        focusable='false'
      >
        <path className={styles.branches} d='M100 0V22H500V0' />
        <path d='M300 0V42M295 36L300 42L305 36' />
      </svg>
      <div className={styles.application}>
        <div className={styles.browserBar}>
          <span className={styles.browserDots} aria-hidden='true'>
            <span />
            <span />
            <span />
          </span>
          <span>Your existing application</span>
        </div>
        <div className={styles.applicationBody}>
          <div className={styles.sidebar} aria-hidden='true'>
            <span />
            <span />
            <span />
          </div>
          <div className={styles.widget}>
            <span className={styles.diagramLabel}>Your widget</span>
            <strong>A small part. A world of possibility.</strong>
            <p>Server-rendered by default. Composed your way.</p>
          </div>
        </div>
      </div>
    </figure>
  );
}

function HomepageHeader() {
  return (
    <header className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}>
          Lightweight by design. Open by nature.
        </p>
        <Heading as='h1' className={styles.title}>
          <span>Your stack.</span>{' '}
          <span>Your pieces.</span>{' '}
          <span>
            Your <em>widget.</em>
          </span>
        </Heading>
        <p className={styles.description}>
          <span>A tiny core, the plugins you need,</span>{' '}
          <span>and the tools you already love.</span>{' '}
          <span>Independent by design. Server-rendered by default.</span>
        </p>
        <div className={styles.actions}>
          <Link
            className={styles.primaryAction}
            to='/docs/getting-started'
          >
            Build your first widget <span aria-hidden='true'>&#8599;</span>
          </Link>
          <Link className={styles.secondaryAction} to='#features'>
            Explore the pieces <span aria-hidden='true'>&#8594;</span>
          </Link>
        </div>
        <code className={styles.command}>npx @merkur/create-widget</code>
      </div>
      <CompositionDiagram />
    </header>
  );
}

export default function Home(): ReactNode {
  return (
    <Layout
      title='Your stack. Your pieces. Your widget.'
      description='Build lightweight microfrontends with a tiny core and composable plugins. Server-rendered by default, ready to integrate into your existing stack.'
    >
      <main className={styles.homepage}>
        <div className={styles.shell}>
          <HomepageHeader />
          <div className={styles.summary}>
            <p>Keep your tools. Keep your freedom.</p>
            <ol>
              <li>Choose a renderer</li>
              <li>
                <span aria-hidden='true'>+</span> Compose with plugins
              </li>
              <li>
                <span aria-hidden='true'>&#8594;</span> Integrate with your
                existing stack
              </li>
            </ol>
          </div>
          <HomepageFeatures />
        </div>
      </main>
    </Layout>
  );
}
