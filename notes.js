export const hosts = ['https://chatgpt.com','https://claude.ai','https://gemini.google.com'];
export function supported(url) {
  try {return hosts.includes(new URL(url).origin);} catch {return false;}
}

// Preserve v1 ChatGPT keys. Dots cannot occur in the original IDs.
export function chatId(url) {
  if (!supported(url)) return null;
  const {origin,pathname}=new URL(url);
  if (origin===hosts[0]) return pathname.match(/\/c\/([\w-]+)(?:\/|$)/)?.[1] || null;
  if (origin===hosts[1]) {
    const id=pathname.match(/^\/chat\/([\w-]+)\/?$/)?.[1];
    return id ? 'claude.'+id : null;
  }
  const match=pathname.match(/^\/(?:u\/(\d+)\/)?(?:app|gem)(?:\/[\w-]+)?\/([\w-]+)\/?$/);
  if (!match || /^\/(?:u\/\d+\/)?gem\/[^/]+\/?$/.test(pathname)) return null;
  return 'gemini.'+(match[1] || '0')+'.'+match[2];
}

export function titleFor(tab,id) {
  if (!id) return 'Scratchpad';
  const provider=id.startsWith('claude.')?'Claude':id.startsWith('gemini.')?'Gemini':'';
  const name=tab.title?.replace(/^(?:ChatGPT|Claude|(?:Google )?Gemini)\s*[-–—]\s*/i,'').replace(/\s+[-–—]\s+(?:Claude|(?:Google )?Gemini)$/i,'').trim();
  const title=name && !/^(ChatGPT|Claude|(?:Google )?Gemini)$/i.test(name)?name:'Chat '+id.split('.').pop().slice(0,8);
  return provider ? provider+' · '+title : title;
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
