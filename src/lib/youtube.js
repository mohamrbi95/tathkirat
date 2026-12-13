// YouTube Data API v3 بمفتاح محصور على رابط الموقع. المفتاح ينحفظ في الجهاز بس
const KEY = 'tk.ytkey';
export const getKey = () => localStorage.getItem(KEY) || '';
export const setKey = (k) => (k ? localStorage.setItem(KEY, k.trim()) : localStorage.removeItem(KEY));

async function yt(path, params) {
  const key = getKey();
  if (!key) throw new Error('أضف مفتاح يوتيوب في الإعدادات');
  const q = new URLSearchParams({ ...params, key });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${q}`);
  const j = await res.json();
  if (!res.ok) throw new Error(j.error?.message || 'خطأ من يوتيوب');
  return j;
}

export function parseDuration(iso) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || '');
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
}
export const fmtDur = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}س ${m}د` : `${m}د`; };

// يقبل: رابط قائمة، رابط قناة، @handle، أو معرف
export async function resolveSource(input) {
  const s = input.trim();
  const list = /[?&]list=([\w-]+)/.exec(s)?.[1] || (/^PL[\w-]{10,}$/.test(s) ? s : null);
  if (list) {
    const j = await yt('playlists', { part: 'snippet', id: list });
    if (!j.items?.length) throw new Error('ما لقيت القائمة');
    const sn = j.items[0].snippet;
    return { type: 'playlist', playlistId: list, title: sn.title, channel: sn.channelTitle, thumb: sn.thumbnails?.medium?.url };
  }
  const handle = /@([\w.-]+)/.exec(s)?.[1];
  const cid = /channel\/(UC[\w-]+)/.exec(s)?.[1] || (/^UC[\w-]{20,}$/.test(s) ? s : null);
  const params = { part: 'snippet,contentDetails' };
  if (cid) params.id = cid; else if (handle) params.forHandle = '@' + handle; else params.forHandle = '@' + s.replace(/^.*\//, '');
  const j = await yt('channels', params);
  if (!j.items?.length) throw new Error('ما لقيت القناة');
  const c = j.items[0];
  return { type: 'channel', playlistId: c.contentDetails.relatedPlaylists.uploads, title: c.snippet.title, channel: c.snippet.title, thumb: c.snippet.thumbnails?.medium?.url };
}

export async function fetchVideos(playlistId, max = 300) {
  const vids = [];
  let pageToken = '';
  while (vids.length < max) {
    const j = await yt('playlistItems', { part: 'snippet,contentDetails', playlistId, maxResults: 50, ...(pageToken ? { pageToken } : {}) });
    for (const it of j.items || []) {
      if (it.snippet.title === 'Private video' || it.snippet.title === 'Deleted video') continue;
      vids.push({ id: it.contentDetails.videoId, title: it.snippet.title, thumb: it.snippet.thumbnails?.medium?.url || '', pos: it.snippet.position, dur: 0 });
    }
    if (!j.nextPageToken) break;
    pageToken = j.nextPageToken;
  }
  for (let i = 0; i < vids.length; i += 50) {
    const j = await yt('videos', { part: 'contentDetails', id: vids.slice(i, i + 50).map((v) => v.id).join(',') });
    const map = Object.fromEntries((j.items || []).map((x) => [x.id, parseDuration(x.contentDetails.duration)]));
    vids.slice(i, i + 50).forEach((v) => { v.dur = map[v.id] || 0; });
  }
  return vids;
}
