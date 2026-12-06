// Growth rules are independent of the 3D models and completion percentage UI.
function calculatedStage(total, completed) {
 if (!total || !completed) return 0;
 if (completed === total) return 3;
 return completed >= 2 && completed >= Math.ceil(total / 2) ? 2 : 1;
}
function normalizeGrowth(items, awards, saved = {}) {
 const growth = {};
 for (const [date, value] of Object.entries(saved || {})) {
  if (validDate(date) && Number.isInteger(value) && value >= 0 && value <= 3) growth[date] = value;
 }
 const totals = new Map();
 for (const item of items) {
  if (item.type !== 'task') continue;
  const count = totals.get(item.date) || {total:0, completed:0};
  count.total++; count.completed += Number(item.done); totals.set(item.date, count);
 }
 for (const [date, count] of totals) growth[date] = Math.max(growth[date] || 0, calculatedStage(count.total, count.completed));
 for (const date of Object.keys(awards)) growth[date] = 3;
 return growth;
}
function stage(showPlantedSprout = true) {
 const k = today(), p = progress(k);
 return Math.max(data.growth[k] || 0, data.awards[k] ? 3 : 0, calculatedStage(p.count, p.done), showPlantedSprout && p.count ? 1 : 0);
}
let growthTimer = null, growthPlaying = false;
function cancelGrowth() { clearTimeout(growthTimer); growthPlaying = false; }
function animateGrowth(from, to) {
 cancelGrowth();
 if (!plant3d || view !== 'home' || from >= to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
 const date = today(), species = data.awards[date] || 'daisy';
 growthPlaying = true;
 function step(value) {
  if (today() !== date || view !== 'home') { cancelGrowth(); render(); return; }
  plant3d.set(species, value);
  if (value === to) { growthPlaying = false; return; }
  growthTimer = setTimeout(() => step(value + 1), 450);
 }
 step(from);
}
// Commit one snapshot: a failed write rolls back tasks, settings, growth and rewards.
function commitTasks(change, message, finishEditor) {
 const before = structuredClone(data), previousStage = stage(),rewardSource=document.activeElement.closest('.entry')?.dataset.id,wasCheck=document.activeElement.matches('.check');
 let awarded, k, saved = false;
 try {
  change();
  awarded = rewardToday();
  k = today();
  data.growth[k] = stage(false);
  if(awarded){data.celebration??=normalizeCelebration(undefined,data.awards);takeRewardMessage(data.celebration,k)}
  saved = persist();
 } finally {
  if (!saved) data = before;
 }
 if (!saved) { render();if(wasCheck)focusTaskCheck(rewardSource); return false; }
 try {
  try {
   render();if(wasCheck)focusTaskCheck(rewardSource); animateGrowth(previousStage, stage());
   if (awarded) showRewardCelebration(k,rewardSource);
   else if (message) notify(message);
  } finally {
   // The editor must finish its committed operation even when the view refresh fails.
   finishEditor?.();
  }
 } catch (e) {
  notify('기록은 저장했지만 화면을 갱신하지 못했어요. 새로고침해 주세요.',true);
  console.warn('화면 갱신 실패:',errorKind(e));
 }
 return true;
}
