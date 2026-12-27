(function(){try{
var vid="";try{vid=localStorage.getItem("stats_vid")||"";if(!vid){vid=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem("stats_vid",vid);}}catch(e){}
var sid="",entry=0;try{sid=sessionStorage.getItem("stats_sid")||"";if(!sid){sid=Math.random().toString(36).slice(2)+Date.now().toString(36);sessionStorage.setItem("stats_sid",sid);entry=1;}}catch(e){}
var utm="";try{var m=/[?&]utm_source=([^&]+)/.exec(location.search||"");if(m)utm=decodeURIComponent(m[1]);}catch(e){}
function send(data){try{
var s=JSON.stringify(data);
if(navigator.sendBeacon){navigator.sendBeacon("/api/stats-hit",new Blob([s],{type:"application/json"}));}
else{var x=new XMLHttpRequest();x.open("POST","/api/stats-hit",true);x.setRequestHeader("Content-Type","application/json");x.send(s);}
}catch(e){}}
send({path:location.pathname,ref:document.referrer||"",vid:vid,sid:sid,entry:entry,utm:utm,
  w:(window.screen&&screen.width)||window.innerWidth||0});
var t0=Date.now(),sent=false;
function stay(){if(sent)return;sent=true;
  var sec=Math.round((Date.now()-t0)/1000);
  if(sec>=2)send({type:"stay",path:location.pathname,vid:vid,sec:sec});}
if(window.addEventListener){window.addEventListener("pagehide",stay,false);window.addEventListener("beforeunload",stay,false);}
else if(window.attachEvent){window.attachEvent("onbeforeunload",stay);}
}catch(e){}})();
