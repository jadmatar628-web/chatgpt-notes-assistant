import {supported,chatId,titleFor,getClips,sections} from './notes.js';
import {makePDF} from './pdf.js';

const $ = selector => document.querySelector(selector);
const editor = $('#text'), local = chrome.storage.local;
const drafts = new Map(), nodes = new Map();
let current,heading,activeWindow,activeTab,version=0,usePad=false,mode='cards',data={};
let port, startTimer, pickVersion=0;
const snapshot = () => ({...data,...Object.fromEntries(drafts)});
const noteKey = () => 'note:' + current;
const belongs = key => key === noteKey() || key.startsWith('clip:' + current + ':');

function warn(message) {
  $('#error').hidden = !message;
  $('#error').textContent = message;
}
function status() {
  const items = getClips(snapshot(),current);
  $('#total').textContent = items.length;
  $('#empty').hidden = !!items.length;
  const words = (mode === 'long' ? editor.value : items.map(c=>c.text).join(' ')).match(/\S+/gu)?.length || 0;
  $('#count').textContent = words + (words === 1 ? ' word' : ' words');
  $('#state').textContent = [...drafts.keys()].some(belongs)
    ? ($('#error').hidden ? 'Saving…' : 'Unsaved') : (items.length || data[noteKey()] ? 'Saved locally' : '');
}
async function save(key,entry) {
  drafts.set(key,entry);
  status();
  try {
    await local.set({[key]:entry});
    if (drafts.get(key) === entry) {
      data[key]=entry;
      drafts.delete(key);
      if (!drafts.size) warn('');
    }
    status();
    return true;
  } catch {
    if (drafts.get(key) === entry) {
      warn('Save failed. Export all as PDF before closing to keep a copy.');
      status();
    }
    return false;
  }
}
function saveLong() {return save(noteKey(),{text:editor.value,title:heading});}
function appendLong(text) {
  editor.value += (editor.value.trim() ? '\n\n' : '') + text;
  editor.scrollTop = editor.scrollHeight;
  return saveLong();
}
function fit(area) {
  if (mode !== 'cards') return;
  area.style.height='auto';
  area.style.height = Math.max(62,area.scrollHeight+3)+'px';
}
function updateCards() {
  const items=getClips(snapshot(),current);
  const keys=new Set(items.map(c=>c.key));
  for (const [key,row] of nodes) {
    if (!keys.has(key)) {row.item.remove();nodes.delete(key);}
  }
  for (const [i,card] of items.entries()) {
    const key=card.key;
    if (!nodes.has(key)) {
      const item=document.createElement('article');
      const top=document.createElement('div');
      top.className='cardhead';
      const label=document.createElement('span');
      const remove=document.createElement('button');
      remove.textContent='Remove';
      remove.className='remove';
      remove.onclick=async()=>{
        if (!confirm('Remove this card?')) return;
        try {
          await local.remove(key);
          drafts.delete(key);
          delete data[key];
          updateCards();
        } catch {warn('Could not remove the card.');}
      };
      top.append(label,remove);
      const area=document.createElement('textarea');
      area.dir='auto';
      area.placeholder='Write your note…';
      area.rows=2;
      area.oninput=()=>{
        fit(area);
        return save(key,{text:area.value,title:heading,kind:card.kind || 'Passage'});
      };
      const insert=document.createElement('button');
      insert.textContent='Append to long note';
      insert.onclick=()=>{
        if (!area.value.trim()) {area.focus();return;}
        setMode('long');
        appendLong(area.value);
      };
      item.append(top,area,insert);
      $('#clips').prepend(item);
      nodes.set(key,{item,area,label});
    }
    const {item,area,label}=nodes.get(key);
    label.textContent=(card.kind || 'Passage') + '  ·  ' + (i+1);
    area.setAttribute('aria-label','Note card ' + (i+1));
    item.className=card.kind==='Code'?'code':'';
    if (area.value!==card.text) {area.value=card.text;fit(area);}
  }
  status();
}
function newCard(text='',kind='Note',focus=false) {
  const key=['clip',current,Date.now(),crypto.randomUUID()].join(':');
  const pending=save(key,{text,kind,title:heading});
  updateCards();
  $('#stack').scrollTop=0;
  if (focus) nodes.get(key).area.focus();
  return pending;
}
function pickerUI(on) {
  $('#pick').setAttribute('aria-pressed',String(on));
  $('#pick span').textContent=on?'Done':'Pick';
  $('#guidance').hidden=!on;
  $('#guidance').textContent=(mode==='cards'?'Click a block to create a card.':'Click a block to append it to the long note.')+' Shift-click for a whole message. Esc to finish.';
}
function stopPicking() {
  clearTimeout(startTimer);
  pickVersion++;
  const previous=port;
  port=null;
  previous?.disconnect();
  pickerUI(false);
}
function setMode(next) {
  if (mode !== next) stopPicking();
  mode=next;
  $('#cards').setAttribute('aria-pressed',String(mode==='cards'));
  $('#long').setAttribute('aria-pressed',String(mode==='long'));
  $('#stack').hidden=mode!=='cards';
  editor.hidden=mode!=='long';
  if (mode==='cards') for (const {area} of nodes.values()) fit(area);
  status();
}
async function pick() {
  if (port || $('#pick').getAttribute('aria-pressed')==='true') return stopPicking();
  const token=++pickVersion, tab=activeTab, destination=current;
  if (!supported(tab?.url) || !current) return;
  if (!drafts.size) warn('');
  pickerUI(true);
  $('#pick span').textContent='…';
  $('#guidance').textContent='Starting the picker…';
  startTimer=setTimeout(()=>{
    if (token!==pickVersion) return;
    stopPicking();
    warn('The page did not respond. Refresh the chat and try again, or highlight text and click Use selection.');
  },3500);
  try {
    await chrome.scripting.executeScript({target:{tabId:tab.id},files:['picker.js']});
    if (token!==pickVersion) return;
    const connection=chrome.tabs.connect(tab.id,{name:'margin-picker',frameId:0});
    port=connection;
    connection.onDisconnect.addListener(()=>{
      const error=chrome.runtime.lastError;
      if (port!==connection) return;
      port=null;
      stopPicking();
      if (error) warn('Picker disconnected. Refresh the chat and try again. '+error.message);
    });
    connection.onMessage.addListener(async msg=>{
      if (port!==connection || current!==destination) return;
      if (msg.path!==new URL(tab.url).pathname) return stopPicking();
      if (msg.ready) {
        clearTimeout(startTimer);
        pickerUI(true);
        return;
      }
      if (!msg.text?.trim()) return;
      const cards=mode==='cards';
      const success=await (cards ? newCard(msg.text,msg.kind) : appendLong(msg.text));
      if (port===connection) connection.postMessage({status:success ? (cards?'Card saved':'Added to long note') : 'Save failed'});
    });
  } catch (error) {
    if (token===pickVersion) {
      stopPicking();
      warn('Check Margin’s site access for this site and refresh the tab. '+error.message);
    }
  }
}
async function useSelection() {
  stopPicking();
  const tab=activeTab, token=pickVersion;
  if (!supported(tab?.url) || !current) return;
  try {
    const [frame]=await chrome.scripting.executeScript({
      target:{tabId:tab.id},
      func:()=>({path:location.pathname,text:window.getSelection()?.toString() || ''})
    });
    if (token!==pickVersion || frame?.result?.path!==new URL(tab.url).pathname) return;
    const text=frame.result.text;
    if (!text.trim()) return warn('Highlight the text in the chat first, then click Use selection.');
    if (text.length>500000) return warn('Choose a smaller passage.');
    if (mode==='cards') await newCard(text,'Passage');
    else await appendLong(text);
  } catch (error) {warn('Could not read the highlighted text. '+error.message);}
}
async function refresh() {
  const seq=++version;
  const [tab]=await chrome.tabs.query({active:true,windowId:activeWindow});
  if (seq!==version) return;
  const id=usePad?'_pad':chatId(tab?.url);
  if (activeTab?.id!==tab?.id || activeTab?.url!==tab?.url || id!==current) stopPicking();
  activeTab=tab;
  if (tab?.id!==layoutTab || tab?.status==='loading' || (supported(tab?.url) && !layoutPort)) connectLayout(tab);
  heading=usePad?'Scratchpad':id?titleFor(tab,id):'Open ChatGPT, Claude or Gemini';
  $('h1').textContent=heading;
  $('h1').title=heading;
  $('#chat').setAttribute('aria-pressed',String(!usePad));
  $('#pad').setAttribute('aria-pressed',String(usePad));
  $('#hint').textContent=usePad?'Shared across all your chats.':id?'':'Open a chat or send your first message. You can use the Scratchpad anytime.';
  $('#selection').disabled=$('#pick').disabled=!supported(tab?.url);
  if (current===id) return;
  current=id;
  $('main').hidden=!id;
  $('#export').disabled=!id;
  editor.disabled=!id;
  editor.value=snapshot()[noteKey()]?.text || '';
  updateCards();
  setMode(mode);
  $('#stack').scrollTop=0;
}
async function download(only) {
  const parts=sections(snapshot(),only);
  if (!parts.length) {warn('Write a note or pick a passage before exporting.');return;}
  const label=only?heading:'All notes';
  const btn=$(only?'#export':'#backup');
  btn.disabled=true;
  try {
    const blob=await makePDF(parts);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download='Margin - '+label.replace(/[\\/:*?"<>|]/g,'-').slice(0,75)+'.pdf';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    if (!drafts.size) warn('');
  } catch {warn('PDF export failed. Try exporting one conversation at a time.');}
  finally {btn.disabled=!!only && !current;}
}
async function start() {
  activeWindow=(await chrome.windows.getCurrent()).id;
  data=await local.get(null);
  chrome.storage.onChanged.addListener((changes,area)=>{
    if (area!=='local') return;
    let changed=false;
    for (const [key,change] of Object.entries(changes)) {
      if (change.newValue===undefined) delete data[key];
      else data[key]=change.newValue;
      if (!belongs(key) || drafts.has(key)) continue;
      if (key===noteKey()) {
        const value=change.newValue?.text || '';
        if (value!==editor.value) editor.value=value;
      }
      changed=true;
    }
    if(changed) updateCards();
  });
  $('#close').onclick=async()=>{
    stopPicking();
    if (drafts.size) {
      warn('Some edits are still unsaved. Wait for saving to finish or export a PDF before closing.');
      return;
    }
    if (chrome.sidePanel.close) {
      try {
        await chrome.sidePanel.close({windowId:activeWindow});
        return;
      } catch { /* Older browser implementations may reject this request. */ }
    }
    window.close();
    setTimeout(()=>warn('Use the × in Chrome’s side panel header to close Margin.'),400);
  };
  editor.oninput=saveLong;
  $('#chat').onclick=()=>{usePad=false;return refresh();};
  $('#pad').onclick=()=>{usePad=true;return refresh();};
  $('#new').onclick=()=>newCard('','Note',true);
  $('#pick').onclick=pick;
  $('#selection').onclick=useSelection;
  $('#cards').onclick=()=>setMode('cards');
  $('#long').onclick=()=>setMode('long');
  $('#export').onclick=()=>download(current);
  $('#backup').onclick=()=>download();
  window.addEventListener('keydown',e=>{if(e.key==='Escape') stopPicking();});
  window.addEventListener('pagehide',()=>{stopPicking();layoutPort?.disconnect();});
  chrome.tabs.onActivated.addListener(info=>{if(info.windowId===activeWindow)refresh();});
  chrome.tabs.onUpdated.addListener((id,change,tab)=>{if(tab.active && tab.windowId===activeWindow)refresh();});
  await refresh();
}
start().catch(()=>warn('Could not load local notes. Check the extension permissions.'));

// The native panel normally reduces the tab viewport. Only reserve the missing
// width when a browser presents its panel above the page instead.
let layoutTab,layoutPort,layoutVersion=0;
async function connectLayout(tab) {
  if (!chrome.tabs.getZoom) return;
  const seq=++layoutVersion;
  layoutPort?.disconnect();
  layoutPort=null;
  layoutTab=tab?.id;
  if (!supported(tab?.url)) return;
  try {
    await chrome.scripting.executeScript({target:{tabId:tab.id},files:['layout.js']});
    if (seq!==layoutVersion) return;
    const channel=chrome.tabs.connect(tab.id,{name:'margin-layout',frameId:0});
    layoutPort=channel;
    channel.onDisconnect.addListener(()=>{
      void chrome.runtime.lastError;
      if(layoutPort===channel) layoutPort=null;
    });
    await sizeLayout();
  } catch { /* Keep Chrome's native layout if the page is still navigating. */ }
}
async function sizeLayout() {
  const channel=layoutPort;
  if(!channel) return;
  try {
    const zoom=await chrome.tabs.getZoom(layoutTab);
    const side=(await chrome.sidePanel.getLayout?.())?.side || 'right';
    if(channel===layoutPort) channel.postMessage({width:window.innerWidth,zoom,side});
  } catch { /* The tab may have closed. */ }
}
window.addEventListener('resize',sizeLayout);
chrome.tabs.onZoomChange?.addListener(e=>{if(e.tabId===layoutTab)sizeLayout();});
