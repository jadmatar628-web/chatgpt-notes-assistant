import {chatId, titleFor, hosts} from './notes.js';

chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true});
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id:'clip', title:'Save to Margin', contexts:['selection'],
      documentUrlPatterns:hosts.map(origin=>origin+'/*')
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'clip' || !info.selectionText?.trim()) return;
  const id = chatId(info.pageUrl || tab.url);
  // Individual keys keep clippings independent of edits in the text area.
  const key = ['clip', id || '_pad', Date.now(), crypto.randomUUID()].join(':');
  chrome.sidePanel.open({windowId:tab.windowId}).catch(() => {});
  try {
    await chrome.storage.local.set({[key]:{text:info.selectionText,title:titleFor(tab,id)}});
    await chrome.action.setBadgeText({text:'',tabId:tab.id});
  } catch {
    await chrome.action.setBadgeText({text:'!',tabId:tab.id});
    await chrome.action.setTitle({title:'Could not save passage. Check local storage.',tabId:tab.id});
  }
});
