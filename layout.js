(() => {
  if(globalThis.marginLayoutInstalled) return;
  globalThis.marginLayoutInstalled=true;
  let release;
  chrome.runtime.onConnect.addListener(channel=>{
    if(channel.name!=='margin-layout') return;
    release?.();
    const css=document.createElement('style');
    let options,timer;
    function measure(){
      if(!options) return;
      const {width,zoom,side}=options;
      const reserved=window.outerWidth-window.innerWidth*zoom;
      // Ignore borders, transient resize events and already docked panels.
      if(!window.outerWidth || reserved< -32 || reserved>=width-32) {
        css.remove();
        return;
      }
      const gap=Math.min(Math.ceil((width-Math.max(0,reserved-16))/zoom),window.innerWidth-200);
      if(gap<=0) {css.remove();return;}
      const rule='html:root {width:calc(100% - '+gap+'px)!important;margin-'+side+':'+gap+'px!important;overflow-x:clip!important} body {max-width:100%!important}';
      if(css.textContent!==rule) css.textContent=rule;
      if(!css.isConnected) document.documentElement.append(css);
    }
    function schedule(){clearTimeout(timer);timer=setTimeout(measure,180);}
    channel.onMessage.addListener(msg=>{options=msg;schedule();});
    window.addEventListener('resize',schedule);
    const cleanup=()=>{
      clearTimeout(timer);
      css.remove();
      window.removeEventListener('resize',schedule);
      if(release===cleanup) release=null;
    };
    release=cleanup;
    channel.onDisconnect.addListener(cleanup);
  });
})();
