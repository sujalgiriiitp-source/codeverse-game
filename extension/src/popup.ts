import {APP_ORIGIN} from './config';
import {access, connection, node, run, status, worker} from './ui';
import {
  PLATFORMS, TOPICS, isPracticeTopic, practiceLink, problemFromUrl, problemLabel, suggestedTopic,
  type PracticeSummary,
} from '../../src/game/practice/protocol';

const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
const problem = problemFromUrl(tab?.url);
const topic = node<HTMLSelectElement>('topic');
topic.add(new Option('Choose a topic',''));
for (const [key,value] of Object.entries(TOPICS)) topic.add(new Option(value.label,key));
topic.value = problem ? suggestedTopic(problem)??'' : '';
node('platform').textContent = problem ? PLATFORMS[problem.platform] : 'ACTIVE TAB';
node('problem').textContent = problem ? problemLabel(problem) : 'No supported practice problem';
node('practice').hidden = !problem;
node('view-problem').hidden = !problem;
node('view-problem').addEventListener('click',()=>{if(problem)void chrome.tabs.create({url:problem.url});});
function showMission() {
  const choice = isPracticeTopic(topic.value) ? TOPICS[topic.value] : null;
  node('mission').hidden = !problem || !choice;
  node('route').textContent = !problem ? 'Open an ordinary LeetCode or CodeChef problem page.' :
    choice ? 'Related mission · '+choice.name : 'Choose a topic to find a related mission.';
}
topic.addEventListener('change',showMission);
showMission();

async function refresh() {
  const state = await connection();
  node('pair').hidden = !!state.username;
  node('progress').hidden = !state.username;
  node('disconnect').hidden = !state.username;
  node('exchange').hidden = !state.fingerprint;
  node('fingerprint').textContent = state.fingerprint ? 'Fingerprint · ' + state.fingerprint : '';
  node<HTMLButtonElement>('record').disabled = !state.username;
}
node('begin').addEventListener('click',()=>void run(async()=>{await access();await worker({action:'begin'});await refresh();}));
node('exchange').addEventListener('submit',event=>{
  event.preventDefault();
  void run(async()=>{
    const code = node<HTMLInputElement>('code');
    await worker({action:'exchange',code:code.value});
    code.value = '';
    await refresh();
    status('Account paired.');
  });
});
node('practice').addEventListener('submit',event=>{
  event.preventDefault();
  if (!problem || !node<HTMLInputElement>('consent').checked) return;
  void run(async()=>{
    const result = await worker<{duplicate:boolean}>({action:'record',record:{
      url:problem.url,topic:topic.value||null,difficulty:node<HTMLSelectElement>('difficulty').value||null,
      outcome:node<HTMLSelectElement>('outcome').value,consent:true,
    }});
    node<HTMLInputElement>('consent').checked = false;
    status(result.duplicate ? 'Already recorded. Edit the topic in CodeVerse Profile.' : 'Saved as user-reported practice. 0 XP.');
  });
});
node('mission').addEventListener('click',()=>void chrome.tabs.create({url:practiceLink(APP_ORIGIN,isPracticeTopic(topic.value)?topic.value:undefined)}));
node('sync').addEventListener('click',()=>void run(async()=>{
  await access();
  const summary = await worker<PracticeSummary>({action:'sync'});
  const review = summary.recommendations[0];
  node('progress-text').textContent = summary.records.length+' user-reported records · '+summary.mastery.reduce((n,m)=>n+m.successes,0)+' validated lab successes.'+
    (review ? ' Nex suggests '+TOPICS[review.topic].name+'.' : '');
  status('Progress synced.');
}));
node('options').addEventListener('click',()=>void chrome.runtime.openOptionsPage());
node('disconnect').addEventListener('click',()=>void run(async()=>{await worker({action:'disconnect'});await refresh();status('Account disconnected.');}));
await refresh().catch(error=>status(error.message));
