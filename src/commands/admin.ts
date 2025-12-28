import {
  PermissionsBitField,
  SlashCommandBuilder,
  userMention,
  type GuildMember,
  type Snowflake,
} from 'discord.js';
import type { SlashCommand } from '../types.js';
import { requireGuild } from '../utils/permissions.js';

export const adminCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('admin')
    .setDescription('Admin and moderation commands')
    .addSubcommand((sc) =>
      sc
        .setName('ban')
        .setDescription('Ban a member')
        .addUserOption((opt) => opt.setName('user').setDescription('User to ban').setRequired(true))
        .addStringOption((opt) => opt.setName('reason').setDescription('Reason').setRequired(false))
    )
    .addSubcommand((sc) =>
      sc
        .setName('kick')
        .setDescription('Kick a member')
        .addUserOption((opt) => opt.setName('user').setDescription('User to kick').setRequired(true))
        .addStringOption((opt) => opt.setName('reason').setDescription('Reason').setRequired(false))
    )
    .addSubcommand((sc) =>
      sc
        .setName('unban')
        .setDescription('Unban a user by user ID')
        .addStringOption((opt) => opt.setName('user_id').setDescription('User ID').setRequired(true))
        .addStringOption((opt) => opt.setName('reason').setDescription('Reason').setRequired(false))
    )
    .addSubcommand((sc) =>
      sc
        .setName('clear')
        .setDescription('Bulk delete messages')
        .addIntegerOption((opt) =>
          opt
            .setName('count')
            .setDescription('Number of messages (1-100)')
            .setMinValue(1)
            .setMaxValue(100)
            .setRequired(true)
        )
    )
    .addSubcommand((sc) =>
      sc
        .setName('send_dm')
        .setDescription('Send a DM to a user')
        .addUserOption((opt) => opt.setName('user').setDescription('User to DM').setRequired(true))
        .addStringOption((opt) => opt.setName('message').setDescription('Message contents').setRequired(true))
    ),

  async execute(interaction) {
    requireGuild(interaction);
    const guild = interaction.guild;

    const sub = interaction.options.getSubcommand(true);

    if (sub === 'ban') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers)) {
        await interaction.reply({ content: 'Missing permission: Ban Members', ephemeral: true });
        return;
      }
      const user = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason') ?? undefined;
      const member = await guild.members.fetch(user.id).catch(() => null);
      if (!member) {
        await interaction.reply({ content: 'User is not in this server.', ephemeral: true });
        return;
      }
      await member.ban({ reason });
      await interaction.reply(`Banned ${userMention(user.id)}${reason ? `: ${reason}` : ''}`);
      return;
    }

    if (sub === 'kick') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.KickMembers)) {
        await interaction.reply({ content: 'Missing permission: Kick Members', ephemeral: true });
        return;
      }
      const user = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason') ?? undefined;
      const member = (await guild.members.fetch(user.id).catch(() => null)) as GuildMember | null;
      if (!member) {
        await interaction.reply({ content: 'User is not in this server.', ephemeral: true });
        return;
      }
      await member.kick(reason);
      await interaction.reply(`Kicked ${userMention(user.id)}${reason ? `: ${reason}` : ''}`);
      return;
    }

    if (sub === 'unban') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers)) {
        await interaction.reply({ content: 'Missing permission: Ban Members', ephemeral: true });
        return;
      }
      const userId = interaction.options.getString('user_id', true) as Snowflake;
      const reason = interaction.options.getString('reason') ?? undefined;
      await guild.bans.remove(userId, reason).catch(async () => {
        await interaction.reply({ content: 'Could not unban that user (not banned or invalid ID).', ephemeral: true });
      });
      if (!interaction.replied) {
        await interaction.reply(`Unbanned ${userMention(userId)}${reason ? `: ${reason}` : ''}`);
      }
      return;
    }

    if (sub === 'clear') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageMessages)) {
        await interaction.reply({ content: 'Missing permission: Manage Messages', ephemeral: true });
        return;
      }
      const count = interaction.options.getInteger('count', true);
      const channel = interaction.channel;
      if (!channel || !channel.isTextBased() || !('bulkDelete' in channel)) {
        await interaction.reply({ content: 'This channel does not support bulk delete.', ephemeral: true });
        return;
      }

      const deleted = await channel.bulkDelete(count, true);
      await interaction.reply({ content: `Deleted ${deleted.size} messages.`, ephemeral: true });
      return;
    }

    if (sub === 'send_dm') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageMessages)) {
        await interaction.reply({ content: 'Missing permission: Manage Messages', ephemeral: true });
        return;
      }
      const user = interaction.options.getUser('user', true);
      const message = interaction.options.getString('message', true);
      await user.send(message).catch(async () => {
        await interaction.reply({ content: 'Could not DM that user (DMs closed).', ephemeral: true });
      });
      if (!interaction.replied) {
        await interaction.reply({ content: `Sent DM to ${userMention(user.id)}.`, ephemeral: true });
      }
    }
  },
};
