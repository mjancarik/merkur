import { createBuildConfig } from './buildConfig.mjs';
import { createTaskConfig } from './taskConfig.mjs';
import { runBuild } from './runBuild.mjs';
import { COMMAND_NAME } from './commands/constant.mjs';

export async function runTask({ cliConfig, merkurConfig, context }) {
  const { command, runTasks } = cliConfig;
  const tasks = Object.entries(merkurConfig.task).filter(([name]) =>
    runTasks.length > 0
      ? runTasks.includes(name)
      : command !== COMMAND_NAME.BUILD || (name !== 'es9' && name !== 'es13'),
  );

  for (const [, definition] of tasks) {
    const config = await createTaskConfig({
      definition,
      merkurConfig,
      cliConfig,
      context,
    });
    const build = await createBuildConfig({
      definition,
      config,
      merkurConfig,
      cliConfig,
      context,
    });
    context.task[definition.name] = await runBuild({
      definition,
      build,
      merkurConfig,
      cliConfig,
      config,
      context,
    });
  }
  return context.task;
}
