import { useState } from 'react';
import styles from './styles.module.css';

type Category =
  | 'Core'
  | 'Data & APIs'
  | 'Routing'
  | 'State & UI'
  | 'Styling'
  | 'Validation';

type Plugin = {
  id: string;
  name: string;
  packageName: string;
  category: Category;
  description: string;
  requirement: string;
  href: string;
  keywords: string;
};

const plugins: Plugin[] = [
  {
    id: 'component',
    name: 'Component',
    packageName: '@merkur/plugin-component',
    category: 'Core',
    description:
      'Adds the widget lifecycle and props/state methods used to load, mount, update, and unmount a component.',
    requirement: 'Base plugin; several other plugins depend on it.',
    href: '/docs/component-plugin',
    keywords: 'lifecycle render hydration ssr',
  },
  {
    id: 'error',
    name: 'Error handling',
    packageName: '@merkur/plugin-error',
    category: 'Core',
    description:
      'Captures errors from widget lifecycle methods, exposes error information, and emits an error event.',
    requirement:
      'Requires component and event-emitter plugins; register it after them.',
    href: '/docs/error-plugin',
    keywords: 'errors exceptions status server middleware',
  },
  {
    id: 'event-emitter',
    name: 'Event emitter',
    packageName: '@merkur/plugin-event-emitter',
    category: 'Core',
    description:
      'Adds on, off, and emit methods for synchronous widget events.',
    requirement: 'No additional plugin dependency.',
    href: '/docs/event-emitter-plugin',
    keywords: 'events listeners communication',
  },
  {
    id: 'http-client',
    name: 'HTTP client',
    packageName: '@merkur/plugin-http-client',
    category: 'Data & APIs',
    description:
      'Makes fetch requests through a configurable transformer pipeline with URL, body, and timeout helpers.',
    requirement: 'Uses the native Fetch API available in the runtime.',
    href: '/docs/http-client-plugin',
    keywords: 'fetch rest api request response network',
  },
  {
    id: 'graphql-client',
    name: 'GraphQL client',
    packageName: '@merkur/plugin-graphql-client',
    category: 'Data & APIs',
    description:
      'Adds named GraphQL request methods, endpoint configuration, and optional response-to-entity mapping.',
    requirement:
      'Requires the HTTP client plugin; requests use its configured transport.',
    href: '/docs/graphql-client-plugin',
    keywords: 'graphql query mutation endpoint',
  },
  {
    id: 'http-cache',
    name: 'HTTP cache',
    packageName: '@merkur/plugin-http-cache',
    category: 'Data & APIs',
    description:
      'Adds response caching and in-flight request deduplication through HTTP client transformers.',
    requirement:
      'Requires the HTTP client plugin and must be registered after it. Server-cache transfer is opt-in.',
    href: '/docs/http-cache-plugin',
    keywords: 'cache deduplicate ssr hydration ttl',
  },
  {
    id: 'router',
    name: 'Router',
    packageName: '@merkur/plugin-router',
    category: 'Routing',
    description:
      'Resolves routes and adds link, redirect, and current-route helpers with route-specific lifecycle hooks.',
    requirement:
      'Requires component and event-emitter plugins. Server route resolution uses widget.props.pathname.',
    href: '/docs/router-plugin',
    keywords: 'navigation routes url browser activate deactivate',
  },
  {
    id: 'session-storage',
    name: 'Session storage',
    packageName: '@merkur/plugin-session-storage',
    category: 'State & UI',
    description:
      'Adds namespaced get, set, and delete helpers with optional time-to-live for stored values.',
    requirement:
      'Uses browser sessionStorage; on the server storage is unavailable and operations return null or false.',
    href: '/docs/session-storage-plugin',
    keywords: 'browser storage ttl persistence',
  },
  {
    id: 'select-preact',
    name: 'Select (Preact)',
    packageName: '@merkur/plugin-select-preact',
    category: 'State & UI',
    description:
      'Provides a Preact context provider and useSelect hook for deriving widget state.',
    requirement:
      'For Preact; components using useSelect must be inside SelectProvider.',
    href: '/docs/select-plugin',
    keywords: 'selector state hooks context provider',
  },
  {
    id: 'css-scrambler',
    name: 'CSS scrambler',
    packageName: '@merkur/plugin-css-scrambler',
    category: 'Styling',
    description:
      'Adds a widget.cn helper for looking up scrambled class names and exposes PostCSS and server entrypoints.',
    requirement:
      'Use the PostCSS/server entrypoints as appropriate for your CSS build and runtime.',
    href: '/docs/css-scrambler-plugin',
    keywords: 'css classes classname postcss server',
  },
  {
    id: 'validation',
    name: 'Validation',
    packageName: '@merkur/plugin-validation',
    category: 'Validation',
    description:
      'Validates widget props at mount and setProps using any schema with a safeParse() method.',
    requirement:
      'Requires component and a compatible schema library; validation can transform parsed props.',
    href: '/docs/validation-plugin',
    keywords: 'schema props safeparse zod esmjschema',
  },
];

const categories = Array.from(new Set(plugins.map(({ category }) => category)));

export default function PluginCatalogue() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const normalizedSearch = search.trim().toLowerCase();
  const filteredPlugins = plugins.filter((plugin) => {
    const matchesCategory = category === 'all' || plugin.category === category;
    const searchableText = [
      plugin.name,
      plugin.packageName,
      plugin.category,
      plugin.description,
      plugin.requirement,
      plugin.keywords,
    ]
      .join(' ')
      .toLowerCase();

    return matchesCategory && searchableText.includes(normalizedSearch);
  });
  const hasFilters = search.length > 0 || category !== 'all';

  function resetFilters() {
    setSearch('');
    setCategory('all');
  }

  return (
    <section className={styles.catalogue} data-testid="plugin-catalogue">
      <div className={styles.controls}>
        <label className={styles.control}>
          <span>Search plugins</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            placeholder="Name, package, or capability"
            data-testid="plugin-catalogue-search"
          />
        </label>
        <label className={styles.control}>
          <span>Category</span>
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.currentTarget.value as Category | 'all')
            }
            data-testid="plugin-catalogue-category"
          >
            <option value="all">All categories</option>
            {categories.map((item) => (
              <option value={item} key={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <button
          className={styles.reset}
          type="button"
          onClick={resetFilters}
          disabled={!hasFilters}
          data-testid="plugin-catalogue-reset"
        >
          Reset filters
        </button>
      </div>

      <p
        className={styles.count}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="plugin-catalogue-count"
      >
        Showing {filteredPlugins.length} of {plugins.length} plugins
      </p>

      {filteredPlugins.length > 0 ? (
        <div
          className={styles.grid}
          data-testid="plugin-catalogue-results"
          aria-label="Plugin results"
        >
          {filteredPlugins.map((plugin) => (
            <article
              className={styles.card}
              key={plugin.id}
              data-testid="plugin-card"
              data-plugin-id={plugin.id}
            >
              <div className={styles.cardHeading}>
                <h3>{plugin.name}</h3>
                <span className={styles.category}>{plugin.category}</span>
              </div>
              <p>{plugin.description}</p>
              <code className={styles.packageName}>{plugin.packageName}</code>
              <p className={styles.requirement}>{plugin.requirement}</p>
              <a className={styles.details} href={plugin.href}>
                Read the guide <span aria-hidden="true">→</span>
              </a>
            </article>
          ))}
        </div>
      ) : (
        <div
          className={styles.empty}
          role="status"
          data-testid="plugin-catalogue-empty"
        >
          <h3>No plugins match these filters</h3>
          <p>Try another search or reset the filters to see all plugins.</p>
          <button type="button" onClick={resetFilters}>
            Reset filters
          </button>
        </div>
      )}
    </section>
  );
}
