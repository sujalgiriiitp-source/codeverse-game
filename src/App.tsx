import {PracticeEntry} from './components/practice/PracticeUI';
import {ChampionshipUI} from './components/championships/ChampionshipUI';
import {useChampionship} from './network/championship-state';
import {useAdventure} from './network/adventure-state';
import {useLearning} from './network/learning-state';
import {AdventureUI} from './components/adventure/AdventureUI';
import {AlgoArenaUI} from './components/arena/ArenaUI';
import {LearningUI} from './components/learning/LearningUI';
import {GameScene} from './components/GameScene';
import {ChallengeDialog,Completion,GameHUD,Lobby,PanelDialog,PauseDialog,Toast} from './components/Interface';
import {PuzzleDialog,UniverseCompletion,UniversePanel} from './components/universe/UniverseUI';
import {MultiplayerShell} from './components/multiplayer/MultiplayerUI';
import {useGame} from './game/store';
export default function App(){
  const championshipModal=useChampionship(s=>s.open||s.terminal);const adventureModal=useAdventure(s=>s.board||s.terminal),learningModal=useLearning(s=>s.open);const world=useGame(s=>s.world),puzzle=useGame(s=>s.activePuzzle);
  const screen=useGame(s=>s.screen),mode=useGame(s=>s.mode),adventure=useGame(s=>s.adventureSession);
  const panel=useGame(s=>s.panel),challenge=useGame(s=>s.activeChallenge),paused=useGame(s=>s.paused);
  return <div className={`app screen-${screen} mode-${mode}${adventure?' adventure-session':''}`}><GameScene/>{screen==='lobby'?<Lobby/>:screen==='playing'?<GameHUD/>:null}{paused&&!panel&&!challenge&&!puzzle&&!adventureModal&&!learningModal&&!championshipModal&&<PauseDialog/>}{panel&&(world!=='dbms'||['progress','future'].includes(panel))&&['guide','progress','help','future'].includes(panel)?<UniversePanel/>:panel?<PanelDialog/>:null}{challenge&&<ChallengeDialog/>}{puzzle&&<PuzzleDialog/>}{screen==='complete'&&(world==='dbms'?<Completion/>:<UniverseCompletion/>)}<Toast/><MultiplayerShell/><AlgoArenaUI/><LearningUI/><AdventureUI/><ChampionshipUI/><PracticeEntry/></div>;
}
