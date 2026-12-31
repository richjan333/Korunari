'use strict';
// Return a position only if the entire bubble fits above the actual speaker.
(function(root){
 function place(p,size,view,obstacles){
  if(!p||![p.x,p.y,p.depth,size.width,size.height,view.width,view.height].every(Number.isFinite)||p.depth < -1||p.depth > 1||p.x<0||p.x>view.width||p.y<0||p.y>view.height)return null;
  const left=Math.max(6,Math.min(view.width-size.width-6,p.x-size.width/2)),top=p.y-size.height-6;
  if(left<6||top<6||left+size.width>view.width-6)return null;
  const right=left+size.width,bottom=top+size.height;
  if(obstacles.some(r=>left<r.right&&right>r.left&&top<r.bottom&&bottom>r.top))return null;
  return {left,top};
 }
 const api={place};if(typeof module!=='undefined')module.exports=api;if(root)root.DialoguePlacement=api;
})(typeof window==='undefined'?null:window);
