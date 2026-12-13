// قراءة وكتابة ملفات JSON في مستودع البيانات عن طريق GitHub REST API (contents)
const API = 'https://api.github.com';

const b64encode = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const b64decode = (b64) => {
  const bin = atob(b64.replace(/\n/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

export class GitHubError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function createRepo({ token, owner, repo, branch = 'main' }) {
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const url = (path) => `${API}/repos/${owner}/${repo}/contents/${encodeURI(path)}`;

  async function req(method, path, body, query = '') {
    let res;
    try {
      res = await fetch(url(path) + query, { method, headers: body ? { ...headers, 'Content-Type': 'application/json' } : headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    } catch (e) {
      throw new GitHubError(0, 'ما فيه اتصال بالنت');
    }
    if (!res.ok) {
      let msg = res.statusText;
      try { msg = (await res.json()).message || msg; } catch {}
      throw new GitHubError(res.status, msg);
    }
    return res.status === 204 ? null : res.json();
  }

  return {
    // يرجع { data, sha } أو null إذا الملف مو موجود
    async read(path) {
      try {
        const j = await req('GET', path, null, `?ref=${branch}&t=${Date.now()}`);
        let text;
        if (j.content) text = b64decode(j.content);
        else if (j.download_url) {
          // ملفات أكبر من 1MB
          const r = await req('GET', path, null, `?ref=${branch}`);
          text = r.content ? b64decode(r.content) : '{}';
        }
        return { data: JSON.parse(text || '{}'), sha: j.sha };
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
    },
    async write(path, data, sha, message) {
      const body = { message: message || `تحديث ${path}`, content: b64encode(JSON.stringify(data, null, 1) + '\n'), branch };
      if (sha) body.sha = sha;
      const j = await req('PUT', path, body);
      return j.content.sha;
    },
    async check() {
      const res = await fetch(`${API}/repos/${owner}/${repo}`, { headers });
      if (res.status === 401) throw new GitHubError(401, 'المفتاح غلط أو منتهي');
      if (res.status === 404) throw new GitHubError(404, 'ما لقيت المستودع. تأكد من الاسم وإن المفتاح له صلاحية عليه');
      if (!res.ok) throw new GitHubError(res.status, res.statusText);
      const j = await res.json();
      return { private: j.private, canPush: j.permissions ? j.permissions.push : true };
    },
  };
}
