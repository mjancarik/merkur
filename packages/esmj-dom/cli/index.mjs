import { fileURLToPath } from 'node:url';

export default function ({ emitter, EMITTER_EVENTS }) {
  emitter.on(
    EMITTER_EVENTS.MERKUR_CONFIG,
    function defaultEntries({ merkurConfig }) {
      merkurConfig.defaultEntries = {
        client: [
          fileURLToPath(
            import.meta.resolve('@merkur/esmj-dom/entries/client.js'),
          ),
        ],
        server: [
          fileURLToPath(
            import.meta.resolve('@merkur/esmj-dom/entries/server.js'),
          ),
        ],
      };

      return merkurConfig;
    },
  );

  emitter.on(EMITTER_EVENTS.TASK_BUILD, function defaultBuild({ build }) {
    return {
      ...build,
      jsxImportSource: '@esmj/dom',
      jsx: 'automatic',
    };
  });
}
