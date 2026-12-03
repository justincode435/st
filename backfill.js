/**
 * backfill.js — OPTIONAL one-time backfill of older videos (Update 26).
 *
 * RSS only returns a channel's latest 15 videos, so at launch each
 * channel shows only its latest 15. This script fills in OLDER videos
 * using the YouTube Data API uploads playlist — it is NOT part of the
 * normal server, and it is NOT required to run the site.
 *
 * Requirements:
 *   YOUTUBE_API_KEY  — a free YouTube Data API key (see README "Durations"
 *                      for how to get one). Quota: ~1 unit per playlist
 *                      page (50 videos). 33 channels x ~200 older videos
 *                      each is roughly 130-150 quota units — a tiny
 *                      fraction of the free 10,000 units/day.
 *   DATABASE_URL     — Postgres connection string (Neon). Backfilled
 *                      videos go straight into the videos table. File
 *                      mode is NOT supported here on purpose: videos
 *                      written to a local file would vanish on the next
 *                      Render redeploy, which defeats the point.
 *
 * Usage:
 *   DATABASE_URL=postgresql://... YOUTUBE_API_KEY=... node backfill.js [--channel <channel_id>] [--max <videos per channel, default 200>]
 *
 * The script is safe to re-run: videos are upserted by video_id, so
 * already-stored videos are just updated, not duplicated. Durations are
 * NOT fetched here — the normal server flow picks them up afterwards.
 */
const { Pool } = require('pg');
const { cleanDescription, videoIdFromLink, isShortVideo } = require('./util');
const fs = require('fs');
const path = require('path');

const API_KEY = process.env.YOUTUBE_API_KEY || '';
const DATABASE_URL = process.env.DATABASE_URL || '';

const args = process.argv.slice(2);
const argVal = (name) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : null; };
const onlyChannel = argVal('--channel');
const maxPerChannel = Math.min(parseInt(argVal('--max') || '200', 10) || 200, 1000);

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function api(path) {
  const url = `https://www.googleapis.com/youtube/v3/${path}${path.includes('?') ? '&' : '?'}key=${API_KEY}`;
  // Fail fast on a stalled API call (no timeout = the script could hang
  // forever on a dead connection). 15s is generous for this API.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  let res;
  try {
    res = await fetch(url, { signal: ctrl.signal });
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('YouTube API request timed out after 15s — check your network / API key, then re-run');
    throw e;
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`YouTube API HTTP ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json();
}

async function backfillChannel(pool, ch) {
  // 1. Find the channel's uploads playlist.
  const chData = await api(`channels?part=contentDetails&id=${ch.channel_id}`);
  const uploads = chData.items && chData.items[0] && chData.items[0].contentDetails &&
    chData.items[0].contentDetails.relatedPlaylists && chData.items[0].contentDetails.relatedPlaylists.uploads;
  if (!uploads) { console.log(`  [${ch.name}] no uploads playlist found — skipped`); return 0; }

  // 2. Page through the uploads playlist, newest first.
  let pageToken = '';
  let stored = 0;
  while (stored < maxPerChannel) {
    const data = await api(`playlistItems?part=snippet,contentDetails&playlistId=${uploads}&maxResults=50${pageToken ? `&pageToken=${pageToken}` : ''}`);
    const items = data.items || [];
    if (!items.length) break;
    for (const item of items) {
      const videoId = (item.contentDetails && item.contentDetails.videoId) || videoIdFromLink(item.snippet && item.snippet.resourceId && item.snippet.resourceId.videoId);
      if (!videoId) continue;
      const sn = item.snippet || {};
      const rawDesc = sn.description || '';
      const cleaned = cleanDescription(rawDesc);
      const desc = cleaned || ch.blurb || ch.description || '';
      await pool.query(
        `INSERT INTO videos (video_id, title, link, channel_id, channel_name, channel_handle, genres, subscribers, thumbnail, description, description_source, published_at, is_short)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (video_id) DO UPDATE SET
           title = EXCLUDED.title, link = EXCLUDED.link, channel_name = EXCLUDED.channel_name,
           channel_handle = EXCLUDED.channel_handle, genres = EXCLUDED.genres,
           subscribers = EXCLUDED.subscribers, thumbnail = EXCLUDED.thumbnail,
           description = EXCLUDED.description, description_source = EXCLUDED.description_source,
           published_at = EXCLUDED.published_at, is_short = EXCLUDED.is_short`,
        [videoId, sn.title || 'Untitled', `https://www.youtube.com/watch?v=${videoId}`, ch.channel_id, ch.name, ch.handle,
         ch.genres || [], typeof ch.subscribers === 'number' ? ch.subscribers : null,
         (sn.thumbnails && sn.thumbnails.high && sn.thumbnails.high.url) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
         desc, cleaned ? 'rss' : ((ch.blurb || ch.description) ? 'channel_blurb' : 'none'),
         sn.publishedAt ? new Date(sn.publishedAt).toISOString() : null,
         isShortVideo({ title: sn.title, description: rawDesc, link: `https://www.youtube.com/watch?v=${videoId}`, durationSeconds: null })]);
      stored++;
      if (stored >= maxPerChannel) break;
    }
    pageToken = data.nextPageToken || '';
    if (!pageToken) break;
    await sleep(200); // be polite to the API
  }
  return stored;
}

async function main() {
  if (!API_KEY) {
    console.error('ERROR: YOUTUBE_API_KEY is not set. Backfill needs a YouTube Data API key (free — see README "Durations" for how to get one).');
    process.exit(2);
  }
  if (!DATABASE_URL) {
    console.error('ERROR: DATABASE_URL is not set. Backfill writes into Postgres (Neon) only — file mode is not supported, because backfilled videos would vanish on the next Render redeploy.');
    process.exit(2);
  }
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'channels.json'), 'utf8'));
  let channels = data.channels || [];
  if (onlyChannel) {
    channels = channels.filter((c) => c.channel_id === onlyChannel);
    if (!channels.length) { console.error(`ERROR: no channel with id ${onlyChannel} in channels.json`); process.exit(2); }
  }
  console.log(`Backfill: ${channels.length} channel(s), up to ${maxPerChannel} older videos each (RSS gives only the latest 15).`);
  const needsSsl = /sslmode=require/i.test(DATABASE_URL) || DATABASE_URL.includes('neon.tech');
  const pool = new Pool({ connectionString: DATABASE_URL, ssl: needsSsl ? { rejectUnauthorized: false } : false, max: 3, connectionTimeoutMillis: 8000 });
  try {
    await pool.query('SELECT 1');
  } catch (e) {
    console.error('ERROR: could not connect to Postgres:', e.message);
    console.error('Check DATABASE_URL — it must be the full connection string from Neon (Dashboard > Connect), starting with postgresql:// and ending ?sslmode=require.');
    await pool.end();
    process.exit(2);
  }
  let total = 0;
  for (const ch of channels) {
    try {
      const n = await backfillChannel(pool, ch);
      total += n;
      console.log(`  [${ch.name}] stored ${n} videos`);
    } catch (e) {
      console.error(`  [${ch.name}] FAILED: ${e.message}`);
    }
    await sleep(300);
  }
  await pool.end();
  console.log(`Done. ${total} videos backfilled into the videos table. Durations for these videos will be fetched by the normal server flow.`);
  console.log('Note: RSS polling will keep adding new uploads after this; re-running this script later only adds videos that are still missing.');
}

main().catch((e) => { console.error('Backfill failed:', e.message); process.exit(1); });
