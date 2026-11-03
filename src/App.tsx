import {GameScene} from './components/GameScene';
import {ChallengeDialog,Completion,GameHUD,Lobby,PanelDialog,PauseDialog,Toast} from './components/Interface';
import {useGame} from './game/store';
export default function App(){
  const screen=useGame(s=>s.screen),mode=useGame(s=>s.mode);
  const panel=useGame(s=>s.panel),challenge=useGame(s=>s.activeChallenge),paused=useGame(s=>s.paused);
  return <div className={`app screen-${screen} mode-${mode}`}><GameScene/>{screen==='lobby'?<Lobby/>:screen==='playing'?<GameHUD/>:null}{paused&&!panel&&!challenge&&<PauseDialog/>}{panel&&<PanelDialog/>}{challenge&&<ChallengeDialog/>}{screen==='complete'&&<Completion/>}<Toast/></div>;
}
