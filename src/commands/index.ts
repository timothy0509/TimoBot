import type { SlashCommand } from '../types.js';
import { adminCommand } from './admin.js';
import { autoresponderCommand } from './autoresponder.js';
import { generalCommand } from './general.js';
import { helloCommand } from './hello.js';
import { levelCommand } from './level.js';
import { pingCommand } from './ping.js';
import { refreshCommand } from './refresh.js';
import { scheduleCommand } from './schedule.js';

export const commands: SlashCommand[] = [
  adminCommand,
  autoresponderCommand,
  generalCommand,
  helloCommand,
  levelCommand,
  pingCommand,
  refreshCommand,
  scheduleCommand,
];

export function getCommandByName(name: string): SlashCommand | undefined {
  return commands.find((cmd) => cmd.data.name === name);
}
