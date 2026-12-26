// Only activated by the side panel in the top frame on a supported chat site.
(() => {
  if (globalThis.marginPickerInstalled) return;
  globalThis.marginPickerInstalled = true;
  let cancel;

  const messageSelector = '[data-message-author-role],[data-message-id],model-response,user-query,[data-testid="user-message"],.font-claude-response,[data-testid="assistant-message"]';
  const turnSelector = '[data-testid^="conversation-turn"],[data-turn],article,[role="article"]';
  const bodySelector = '.markdown,.prose,message-content,.query-text,.standard-markdown,.font-claude-response-body,[class*="markdown-body"],[class*="whitespace-pre-wrap"]';
  const blockSelector = 'p,li,h1,h2,h3,h4,h5,h6,blockquote,code,dt,dd,figcaption';
  const excluded = 'input,textarea,select,button,[role="button"],[role="textbox"],[role="menu"],[role="navigation"],nav,[contenteditable]:not([contenteditable="false"])';
  const types = {PRE:'Code',TABLE:'Table',LI:'List item',P:'Paragraph',BLOCKQUOTE:'Quote',CODE:'Code'};

  function identify(el,whole) {
    if (!(el instanceof Element) || el.closest(excluded)) return;
    const message=el.closest(messageSelector);
    const turn=el.closest(turnSelector);
    const body=el.closest(bodySelector);
    const root=message || turn || body;
    if (!root && el.closest('aside,header,footer,[role="dialog"]')) return;
    const block=el.closest('pre,table') || el.closest(blockSelector);
    // A message may be a plain div in a split view or a new rendering layout.
    // Never select the entire page or conversation as a fallback.
    let node=block;
    if (whole && root) node=root;
    if (!node) {
      const leaf=el.closest('div,section,span');
      const hasText=leaf && Array.from(leaf.childNodes).some(n=>n.nodeType===3 && n.textContent.trim());
      if (hasText) node=leaf;
      else if (root && (el===root || el===body)) node=body || root;
      else if (el.matches('strong,b,i,em,a,small,mark')) node=el;
    }
    if (!node || node.matches('main,[role="main"],body,html')) return;
    const r=node.getBoundingClientRect();
    if (!r.width || !r.height) return;
    return {node,kind:types[node.tagName] || (node===root?'Message':'Text'),r};
  }

  chrome.runtime.onConnect.addListener(port=>{
    if (port.name!=='margin-picker') return;
    cancel?.();
    const path=location.pathname;
    const box=document.createElement('div');
    const label=document.createElement('div');
    const style='all:initial;position:fixed!important;pointer-events:none!important;box-sizing:border-box;z-index:2147483646;';
    box.style.cssText=style+'display:none;border:2px solid #357bff;border-radius:6px;background:#397dff22;';
    label.style.cssText=style+'z-index:2147483647;background:#2055c6;color:white;padding:5px 9px;font:600 12px/16px system-ui;border-radius:5px;left:12px;top:12px;max-width:90vw';
    box.setAttribute('aria-hidden','true');
    label.setAttribute('aria-hidden','true');
    label.textContent='Margin is ready  ·  Click text  ·  Esc to finish';
    // Isolate the indicator from page CSS. A manual popover sits above sticky
    // headers and other stacking contexts without taking mouse focus.
    const host=document.createElement('div');
    host.style.cssText='all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;border:0!important;background:transparent!important;';
    const layer=host.attachShadow({mode:'closed'});
    layer.append(box,label);
    document.documentElement.append(host);
    if (host.showPopover) {
      host.setAttribute('popover','manual');
      try {host.showPopover();} catch {host.removeAttribute('popover');}
    }
    const listeners=[];
    function listen(target,type,fn) {
      target.addEventListener(type,fn,{capture:true,passive:false});
      listeners.push(()=>target.removeEventListener(type,fn,true));
    }
    let last,closed=false,timer,pressed=false;
    const stop=cancel=()=>{
      if (closed) return;
      closed=true;
      clearTimeout(timer);
      for (const off of listeners) off();
      host.remove();
      cancel=undefined;
      port.disconnect();
    };
    port.onDisconnect.addListener(stop);
    function notify(status) {
      clearTimeout(timer);
      label.textContent=status;
      timer=setTimeout(()=>{timer=null;if(last)draw(...last);},850);
    }
    port.onMessage.addListener(msg=>{if(msg.status)notify(msg.status);});

    function hit(x,y,whole) {
      const stack=document.elementsFromPoint(x,y);
      for (const el of stack) {
        if (el===host || el===box || el===label) continue;
        if (el.shadowRoot?.elementsFromPoint) {
          for (const child of el.shadowRoot.elementsFromPoint(x,y)) {
            if (child===el) break;
            if (child.closest(excluded)) return;
            const nested=identify(child,whole);
            if (nested) return nested;
          }
        }
        if (el.closest(excluded)) return;
        const item=identify(el,whole);
        if (item) return item;
      }
    }
    function draw(x,y,whole) {
      if (location.pathname!==path) return stop();
      if (!host.isConnected) {
        host.removeAttribute('popover');
        document.documentElement.append(host);
      }
      last=[x,y,whole];
      const item=hit(x,y,whole);
      if (!item) {
        box.style.display='none';
        label.style.left=label.style.top='12px';
        if (!timer) label.textContent='Move over text  ·  Esc to finish';
        return;
      }
      const {r,kind}=item;
      Object.assign(box.style,{display:'block',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
      label.style.left=Math.max(4,Math.min(r.left,innerWidth-240))+'px';
      label.style.top=Math.max(4,Math.min(innerHeight-34,r.top>34?r.top-30:r.bottom+3))+'px';
      if (!timer) label.textContent=kind+'  ·  Click to save  ·  Esc to finish';
    }
    function capture(e) {
      if (location.pathname!==path) return stop();
      const item=hit(e.clientX,e.clientY,e.shiftKey);
      if (!item) return notify('Choose a text block in the conversation');
      const {node,kind}=item;
      const source=node.matches('pre') ? node.querySelector('code') || node : node;
      const text=source.innerText?.replace(/\n+$/,'');
      if (!text?.trim()) return notify('No visible text here');
      if (text.length>500000) return notify('Pick a smaller section');
      try { port.postMessage({text,kind,path}); } catch { stop(); }
    }
    function block(e) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    // Some chat controls consume the click or replace the node before mouseup.
    // Save on the primary press and ignore the matching follow-up click.
    listen(window,'pointerdown',e=>{
      if (e.button!==0 || !e.isTrusted || e.pointerType==='touch') return;
      block(e);
      pressed=true;
      capture(e);
    });
    listen(window,'click',e=>{
      if (e.button!==0 || !e.isTrusted) return;
      block(e);
      if (!pressed) capture(e);
      pressed=false;
    });
    listen(window,'pointercancel',()=>{pressed=false;});
    listen(window,'pointermove',e=>draw(e.clientX,e.clientY,e.shiftKey));
    listen(window,'mousemove',e=>{
      if (!last || e.clientX!==last[0] || e.clientY!==last[1]) draw(e.clientX,e.clientY,e.shiftKey);
    });
    for(const type of ['scroll','resize']) listen(window,type,()=>{if(last)draw(...last);});
    listen(window,'keydown',e=>{
      if(e.key==='Escape') {block(e);stop();}
      else if(e.key==='Shift' && last) draw(last[0],last[1],true);
    });
    listen(window,'keyup',e=>{if(e.key==='Shift' && last)draw(last[0],last[1],false);});
    listen(window,'pagehide',stop);
    listen(document,'visibilitychange',()=>{if(document.hidden)stop();});
    port.postMessage({ready:true,path});
  });
})();
