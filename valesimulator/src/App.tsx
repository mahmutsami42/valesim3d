import GameCanvas from './ui/GameCanvas'
import Hud from './ui/Hud'
import Computer from './ui/Computer'
import KeyWall from './ui/KeyWall'
import CheckIn from './ui/CheckIn'
import Payment from './ui/Payment'
import { HelpPanel, LostNotice, MainMenu, PauseMenu, Report } from './ui/Menus'
import { useGame } from './game/store'

export default function App() {
  const phase = useGame((s) => s.phase)
  const panel = useGame((s) => s.ui.panel)
  const setPanel = useGame((s) => s.setPanel)
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 font-sans text-white">
      <GameCanvas />
      {phase === 'menu' && <MainMenu />}
      {phase === 'playing' && (
        <>
          <Hud />
          {panel === 'computer' && <Computer />}
          {panel === 'keywall' && <KeyWall />}
          {panel === 'checkin' && <CheckIn />}
          {panel === 'payment' && <Payment />}
          {panel === 'pause' && <PauseMenu />}
          {panel === 'lostnotice' && <LostNotice />}
          {panel === 'help' && <HelpPanel onClose={() => setPanel(null)} />}
        </>
      )}
      {phase === 'report' && <Report />}
    </div>
  )
}

// Hata ayıklama / otomatik test kancası
;(window as unknown as { __vale: typeof useGame }).__vale = useGame
