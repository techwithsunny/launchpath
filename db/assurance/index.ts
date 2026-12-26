import type { LaunchPathDatabase } from '../client';
import {
  runCommand,
  type AssuranceCommand,
  type CommandResult,
  type CommandScope,
} from './command';
import { decisionCommands } from './commands/decisions';
import { goLiveCommands } from './commands/go-live';
import { planCommands } from './commands/plan';
import { trainingCommands } from './commands/training';
import { uatCommands } from './commands/uat';

const commands = {
  ...decisionCommands,
  ...uatCommands,
  ...planCommands,
  ...trainingCommands,
  ...goLiveCommands,
} as const;

export type AssuranceAction = keyof typeof commands;

export function findCommand(action: string): AssuranceCommand | null {
  return Object.hasOwn(commands, action)
    ? commands[action as AssuranceAction]
    : null;
}

export async function runAssuranceCommand(
  database: LaunchPathDatabase,
  scope: CommandScope,
  action: string,
  input: unknown,
  clock?: () => Date,
): Promise<CommandResult> {
  const definition = findCommand(action);
  return definition
    ? runCommand(database, scope, action, definition, input, clock)
    : { ok: false, message: 'That action does not exist.' };
}
