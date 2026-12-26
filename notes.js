// Only the conversation ID is needed. Ignore query parameters and project prefixes.
export function chatId(url) {
  try {
    const u = new URL(url);
    if (u.origin === 'https://chatgpt.com') {
      return u.pathname.match(/\/c\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1] || null;
    }
  } catch { /* Chrome hides the URL of tabs outside the allowed site. */ }
  return null;
}

export function titleFor(tab, id) {
  if (!id) return 'Scratchpad';
  const name = tab.title?.replace(/^ChatGPT\s*[-–—]\s*/i, '').trim();
  return name && name !== 'ChatGPT' ? name : 'Chat ' + id.slice(0,8);
}

export function getClips(data, id) {
  return Object.keys(data).filter(k => k.startsWith('clip:' + id + ':'))
    .sort().map(key => ({key, ...data[key]}));
}

export function sections(data, only) {
  const ids = only ? [only] : [...new Set(Object.keys(data)
    .filter(k => /^(note|clip):/.test(k)).map(k => k.split(':')[1]))];
  return ids.map(id => {
    const note = data['note:' + id];
    const cards = getClips(data,id).filter(c => c.text.trim());
    return {id, title:note?.title || cards[0]?.title || 'Scratchpad', text:note?.text || '', cards};
  }).filter(s => s.text.trim() || s.cards.length);
}
