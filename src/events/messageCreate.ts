import type { Client, Message } from 'discord.js';
import { Events } from 'discord.js';
import type { CommandContext } from '../types.js';
import { levelFromXp } from '../utils/leveling.js';
import { logger } from '../utils/logger.js';

const XP_COOLDOWN_MS = 60_000;
const XP_PER_MESSAGE_MIN = 5;
const XP_PER_MESSAGE_MAX = 10;

// Cooldowns
const lastXpByUser = new Map<string, number>();
const lastResponderByKey = new Map<string, number>();
const RESPONDER_COOLDOWN_MS = 5_000;

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function registerMessageCreate(client: Client, deps: Pick<CommandContext, 'repos'>): void {
  client.on(Events.MessageCreate, async (message: Message) => {
    if (!message.inGuild()) return;
    if (message.author.bot) return;

    const guildId = message.guildId;
    const contentLower = message.content.toLowerCase();

    // Auto-responders (contains phrase)
    try {
      const matches = deps.repos.autoresponders.findMatchingTriggers(guildId, contentLower);
      for (const r of matches) {
        // Cooldown per (guild,trigger,channel)
        const key = `${guildId}:${r.trigger}:${message.channelId}`;
        const last = lastResponderByKey.get(key) ?? 0;
        if (Date.now() - last < RESPONDER_COOLDOWN_MS) continue;
        lastResponderByKey.set(key, Date.now());
        await message.reply({ content: r.response, allowedMentions: { repliedUser: false, parse: [] } });
        // Only one responder per message to reduce spam
        break;
      }
    } catch (err) {
      logger.error('Auto-responder failure', err);
    }

    // Leveling XP from chat activity
    try {
      const userKey = `${guildId}:${message.author.id}`;
      const lastXp = lastXpByUser.get(userKey) ?? 0;
      if (Date.now() - lastXp >= XP_COOLDOWN_MS) {
        lastXpByUser.set(userKey, Date.now());

        const row =
          deps.repos.leveling.get(guildId, message.author.id) ??
          ({
            guild_id: guildId,
            user_id: message.author.id,
            xp: 0,
            level: 0,
            daily_streak: 0,
            last_daily_claim: null,
            updated_at: Date.now(),
          } as const);

        const gained = randInt(XP_PER_MESSAGE_MIN, XP_PER_MESSAGE_MAX);
        const nextXp = row.xp + gained;
        const nextLevel = levelFromXp(nextXp);

        deps.repos.leveling.upsert({
          ...row,
          xp: nextXp,
          level: nextLevel,
          updated_at: Date.now(),
        });
      }
    } catch (err) {
      logger.error('Leveling update failure', err);
    }
  });
}
