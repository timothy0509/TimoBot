import type { ChatInputCommandInteraction } from 'discord.js';
import { PermissionsBitField } from 'discord.js';

export function requireGuild(
  interaction: ChatInputCommandInteraction
): asserts interaction is ChatInputCommandInteraction & { guildId: string; guild: NonNullable<ChatInputCommandInteraction['guild']> } {
  if (!interaction.inGuild() || !interaction.guildId || !interaction.guild) {
    throw new Error('This command can only be used in a server.');
  }
}

export function memberHas(interaction: ChatInputCommandInteraction, permission: bigint): boolean {
  if (!interaction.inGuild()) return false;
  const member = interaction.member;
  if (!member || typeof member.permissions === 'string') return false;
  return new PermissionsBitField(member.permissions).has(permission);
}
