import {API_ORIGIN, APP_ORIGIN} from './config';
import {connection, node, run, status, worker} from './ui';

node('endpoints').textContent = 'Game · '+APP_ORIGIN+' / API · '+API_ORIGIN;
node('preview').addEventListener('submit',event=>{
  event.preventDefault();
  void run(async()=>{
    const field = node<HTMLInputElement>('preview-key');
    await worker({action:'preview',key:field.value});
    field.value='';
    status('Preview key saved for this browser session.');
  });
});
node('clear-preview').addEventListener('click',()=>void run(async()=>{await worker({action:'preview',key:''});status('Preview key cleared.');}));
node('disconnect').addEventListener('click',()=>void run(async()=>{await worker({action:'disconnect'});await connection();status('Account disconnected.');}));
void connection().catch(error=>status(error.message));
