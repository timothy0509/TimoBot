import type { Db } from './database.js';

export type ScheduledAnnouncementRow = {
  id: number;
  guild_id: string;
  channel_id: string;
  creator_id: string;
  message: string;
  run_at: number;
  created_at: number;
};

export type AlarmRow = {
  id: number;
  guild_id: string;
  channel_id: string;
  user_id: string;
  run_at: number;
  created_at: number;
};

export type AutoResponderRow = {
  guild_id: string;
  trigger: string;
  response: string;
  created_by: string;
  created_at: number;
};

export type LevelRow = {
  guild_id: string;
  user_id: string;
  xp: number;
  level: number;
  daily_streak: number;
  last_daily_claim: number | null;
  updated_at: number;
};

export function createRepositories(db: Db) {
  return {
    scheduled: {
      create: (row: Omit<ScheduledAnnouncementRow, 'id'>): number => {
        const stmt = db.prepare(
          `INSERT INTO scheduled_announcements (guild_id, channel_id, creator_id, message, run_at, created_at)
           VALUES (@guild_id, @channel_id, @creator_id, @message, @run_at, @created_at)`
        );
        const res = stmt.run(row);
        return Number(res.lastInsertRowid);
      },
      listByGuild: (guildId: string): ScheduledAnnouncementRow[] =>
        db
          .prepare(
            `SELECT id, guild_id, channel_id, creator_id, message, run_at, created_at
             FROM scheduled_announcements
             WHERE guild_id = ? AND run_at >= ?
             ORDER BY run_at ASC`
          )
          .all(guildId, Date.now()) as ScheduledAnnouncementRow[],
      listDue: (now: number): ScheduledAnnouncementRow[] =>
        db
          .prepare(
            `SELECT id, guild_id, channel_id, creator_id, message, run_at, created_at
             FROM scheduled_announcements
             WHERE run_at <= ?
             ORDER BY run_at ASC`
          )
          .all(now) as ScheduledAnnouncementRow[],
      deleteById: (id: number): boolean => {
        const res = db.prepare(`DELETE FROM scheduled_announcements WHERE id = ?`).run(id);
        return res.changes > 0;
      },
    },
    alarms: {
      create: (row: Omit<AlarmRow, 'id'>): number => {
        const stmt = db.prepare(
          `INSERT INTO alarms (guild_id, channel_id, user_id, run_at, created_at)
           VALUES (@guild_id, @channel_id, @user_id, @run_at, @created_at)`
        );
        const res = stmt.run(row);
        return Number(res.lastInsertRowid);
      },
      listDue: (now: number): AlarmRow[] =>
        db
          .prepare(
            `SELECT id, guild_id, channel_id, user_id, run_at, created_at
             FROM alarms
             WHERE run_at <= ?
             ORDER BY run_at ASC`
          )
          .all(now) as AlarmRow[],
      deleteById: (id: number): boolean => {
        const res = db.prepare(`DELETE FROM alarms WHERE id = ?`).run(id);
        return res.changes > 0;
      },
    },
    autoresponders: {
      upsert: (row: AutoResponderRow): void => {
        db.prepare(
          `INSERT INTO autoresponders (guild_id, trigger, response, created_by, created_at)
           VALUES (@guild_id, @trigger, @response, @created_by, @created_at)
           ON CONFLICT(guild_id, trigger) DO UPDATE SET
             response=excluded.response,
             created_by=excluded.created_by,
             created_at=excluded.created_at`
        ).run(row);
      },
      listByGuild: (guildId: string): AutoResponderRow[] =>
        db
          .prepare(
            `SELECT guild_id, trigger, response, created_by, created_at
             FROM autoresponders
             WHERE guild_id = ?
             ORDER BY trigger ASC`
          )
          .all(guildId) as AutoResponderRow[],
      delete: (guildId: string, trigger: string): boolean => {
        const res = db.prepare(`DELETE FROM autoresponders WHERE guild_id = ? AND trigger = ?`).run(guildId, trigger);
        return res.changes > 0;
      },
      findMatchingTriggers: (guildId: string, messageLower: string): AutoResponderRow[] => {
        // For small sets, scanning is fine. If it grows, consider FTS.
        const rows =
          db
            .prepare(
              `SELECT guild_id, trigger, response, created_by, created_at
               FROM autoresponders
               WHERE guild_id = ?`
            )
            .all(guildId) as AutoResponderRow[];
        return rows.filter((r) => messageLower.includes(r.trigger.toLowerCase()));
      },
    },
    leveling: {
      get: (guildId: string, userId: string): LevelRow | undefined =>
        db
          .prepare(
            `SELECT guild_id, user_id, xp, level, daily_streak, last_daily_claim, updated_at
             FROM levels WHERE guild_id = ? AND user_id = ?`
          )
          .get(guildId, userId) as LevelRow | undefined,
      upsert: (row: LevelRow): void => {
        db.prepare(
          `INSERT INTO levels (guild_id, user_id, xp, level, daily_streak, last_daily_claim, updated_at)
           VALUES (@guild_id, @user_id, @xp, @level, @daily_streak, @last_daily_claim, @updated_at)
           ON CONFLICT(guild_id, user_id) DO UPDATE SET
             xp=excluded.xp,
             level=excluded.level,
             daily_streak=excluded.daily_streak,
             last_daily_claim=excluded.last_daily_claim,
             updated_at=excluded.updated_at`
        ).run(row);
      },
      topXp: (guildId: string, limit: number): LevelRow[] =>
        db
          .prepare(
            `SELECT guild_id, user_id, xp, level, daily_streak, last_daily_claim, updated_at
             FROM levels WHERE guild_id = ?
             ORDER BY xp DESC LIMIT ?`
          )
          .all(guildId, limit) as LevelRow[],
      topStreak: (guildId: string, limit: number): LevelRow[] =>
        db
          .prepare(
            `SELECT guild_id, user_id, xp, level, daily_streak, last_daily_claim, updated_at
             FROM levels WHERE guild_id = ?
             ORDER BY daily_streak DESC, xp DESC LIMIT ?`
          )
          .all(guildId, limit) as LevelRow[],
      rankByXp: (guildId: string, userId: string): number | null => {
        const row = db
          .prepare(
            `SELECT 1 + (
               SELECT COUNT(*) FROM levels AS l2
                 WHERE l2.guild_id = l.guild_id AND l2.xp > l.xp
             ) AS rank
             FROM levels AS l
             WHERE l.guild_id = ? AND l.user_id = ?`
          )
          .get(guildId, userId) as { rank: number } | undefined;
        return row?.rank ?? null;
      },
      rankByStreak: (guildId: string, userId: string): number | null => {
        const row = db
          .prepare(
            `SELECT 1 + (
               SELECT COUNT(*) FROM levels AS l2
                 WHERE l2.guild_id = l.guild_id AND (
                   l2.daily_streak > l.daily_streak OR (l2.daily_streak = l.daily_streak AND l2.xp > l.xp)
                 )
             ) AS rank
             FROM levels AS l
             WHERE l.guild_id = ? AND l.user_id = ?`
          )
          .get(guildId, userId) as { rank: number } | undefined;
        return row?.rank ?? null;
      },
    },
  };
}
