import { EmbedBuilder, SlashCommandBuilder, userMention } from 'discord.js';
import type { SlashCommand } from '../types.js';
import { requireGuild } from '../utils/permissions.js';
import { levelFromXp, xpForNextLevel } from '../utils/leveling.js';

const DAILY_XP = 250;

export const levelCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('level')
    .setDescription('Leveling commands')
    .addSubcommand((sc) => sc.setName('daily').setDescription('Claim a daily XP reward'))
    .addSubcommand((sc) =>
      sc
        .setName('level')
        .setDescription('Show your current level and XP')
        .addUserOption((opt) => opt.setName('user').setDescription('User').setRequired(false))
    )
    .addSubcommand((sc) =>
      sc
        .setName('rank')
        .setDescription('Show your rank on leaderboards')
        .addUserOption((opt) => opt.setName('user').setDescription('User').setRequired(false))
    )
    .addSubcommand((sc) =>
      sc
        .setName('leaderboard')
        .setDescription('Show the top XP and streak leaderboard')
        .addIntegerOption((opt) => opt.setName('limit').setDescription('Max entries (default 10)').setMinValue(1).setMaxValue(25))
    ),

  async execute(interaction, ctx) {
    requireGuild(interaction);
    const sub = interaction.options.getSubcommand(true);

    if (sub === 'daily') {
      const now = Date.now();
      const day = Math.floor(now / 86_400_000);

      const current =
        ctx.repos.leveling.get(interaction.guildId, interaction.user.id) ??
        ({
          guild_id: interaction.guildId,
          user_id: interaction.user.id,
          xp: 0,
          level: 0,
          daily_streak: 0,
          last_daily_claim: null,
          updated_at: now,
        } as const);

      const lastDay = current.last_daily_claim ? Math.floor(current.last_daily_claim / 86_400_000) : null;
      if (lastDay === day) {
        await interaction.reply({ content: 'You already claimed your daily reward today.', ephemeral: true });
        return;
      }

      const nextStreak = lastDay === day - 1 ? current.daily_streak + 1 : 1;
      const nextXp = current.xp + DAILY_XP;
      const nextLevel = levelFromXp(nextXp);

      ctx.repos.leveling.upsert({
        ...current,
        xp: nextXp,
        level: nextLevel,
        daily_streak: nextStreak,
        last_daily_claim: now,
        updated_at: now,
      });

      await interaction.reply({
        content: `Daily claimed: +${DAILY_XP} XP. Streak: ${nextStreak} day(s). Level: ${nextLevel}.`,
        ephemeral: true,
      });
      return;
    }

    if (sub === 'level') {
      const user = interaction.options.getUser('user') ?? interaction.user;
      const row =
        ctx.repos.leveling.get(interaction.guildId, user.id) ??
        ({ xp: 0, level: 0, daily_streak: 0, last_daily_claim: null } as const);

      const needed = xpForNextLevel(row.level);
      const embed = new EmbedBuilder()
        .setTitle('Level')
        .setDescription(`${userMention(user.id)}`)
        .addFields(
          { name: 'XP', value: `${row.xp}`, inline: true },
          { name: 'Level', value: `${row.level}`, inline: true },
          { name: 'Next Level At', value: `${needed} XP`, inline: true },
          { name: 'Daily Streak', value: `${row.daily_streak} day(s)`, inline: true }
        )
        .setColor(0x00aaff);

      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (sub === 'rank') {
      const user = interaction.options.getUser('user') ?? interaction.user;
      const xpRank = ctx.repos.leveling.rankByXp(interaction.guildId, user.id);
      const streakRank = ctx.repos.leveling.rankByStreak(interaction.guildId, user.id);

      await interaction.reply({
        ephemeral: true,
        content: `${userMention(user.id)} ranks:\n- XP rank: ${xpRank ?? 'unranked'}\n- Streak rank: ${streakRank ?? 'unranked'}`,
      });
      return;
    }

    if (sub === 'leaderboard') {
      const limit = interaction.options.getInteger('limit') ?? 10;
      const topXp = ctx.repos.leveling.topXp(interaction.guildId, limit);
      const topStreak = ctx.repos.leveling.topStreak(interaction.guildId, limit);

      const xpLines = topXp.map((r, idx) => `${idx + 1}. ${userMention(r.user_id)} — ${r.xp} XP (lvl ${r.level})`);
      const streakLines = topStreak.map(
        (r, idx) => `${idx + 1}. ${userMention(r.user_id)} — ${r.daily_streak} day(s) (XP ${r.xp})`
      );

      const embed = new EmbedBuilder()
        .setTitle('Leaderboards')
        .addFields(
          { name: 'Top XP', value: xpLines.length ? xpLines.join('\n') : 'No data.', inline: false },
          { name: 'Top Daily Streak', value: streakLines.length ? streakLines.join('\n') : 'No data.', inline: false }
        )
        .setColor(0x00aaff);

      await interaction.reply({ embeds: [embed] });
    }
  },
};
