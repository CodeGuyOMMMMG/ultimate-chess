import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { AudioSync, ConfirmDialog, Toast } from './components/Common';
import { HomePage } from './pages/HomePage';
import { PlayPage } from './pages/PlayPage';
import { OnlinePage } from './pages/OnlinePage';
import { BotsPage } from './pages/BotsPage';
import { ChaosPage } from './pages/ChaosPage';
import { GamePage } from './pages/GamePage';
import { CustomizePage, ShopPage } from './pages/CustomizePage';
import { ProfilePage } from './pages/ProfilePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { SettingsPage } from './pages/SettingsPage';
import { HistoryPage } from './pages/HistoryPage';
import { AnalysisPage } from './pages/AnalysisPage';
import { WelcomePage } from './pages/WelcomePage';
import { CustomPage } from './pages/CustomPage';
import { AdminPage } from './pages/AdminPage';
import { useApp } from './stores/app';
import { connectSocket, getSocket, NEEDS_SERVER } from './lib/api';
import { ServerGate } from './components/ServerGate';

function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export default function App() {
  const location = useLocation();
  const { user, setOnline, boot, setActiveGame } = useApp();

  useEffect(() => {
    if (NEEDS_SERVER) return;
    void boot();
  }, []);

  useEffect(() => {
    if (!user) {
      setOnline(false);
      return;
    }
    connectSocket(user.id).then((res) => {
      if (res?.match?.id) setActiveGame(String(res.match.id));
    });
    const socket = getSocket();
    const onConnect = () => {
      setOnline(true);
      // Re-authenticate after a reconnect: the server keeps no session on the socket.
      socket.emit('auth', { userId: user.id }, () => {});
    };
    const onDisconnect = () => setOnline(false);
    const onEnded = (payload: { game?: { id: string } }) => {
      const current = useApp.getState().activeGameId;
      if (!payload?.game?.id || payload.game.id === current) setActiveGame(null);
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('game:ended', onEnded);
    setOnline(socket.connected);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('game:ended', onEnded);
    };
  }, [user?.id]);

  if (NEEDS_SERVER) {
    return <ServerGate onConnected={() => window.location.reload()} />;
  }

  return (
    <div className="app-shell">
      <AudioSync />
      <Navbar />
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<PageTransition><HomePage /></PageTransition>} />
          <Route path="/play" element={<PageTransition><PlayPage /></PageTransition>} />
          <Route path="/online" element={<PageTransition><OnlinePage /></PageTransition>} />
          <Route path="/bots" element={<PageTransition><BotsPage /></PageTransition>} />
          <Route path="/chaos" element={<PageTransition><ChaosPage /></PageTransition>} />
          <Route path="/custom" element={<PageTransition><CustomPage /></PageTransition>} />
          <Route path="/admin" element={<PageTransition><AdminPage /></PageTransition>} />
          <Route path="/game/:id" element={<GamePage />} />
          <Route path="/customize" element={<PageTransition><CustomizePage /></PageTransition>} />
          <Route path="/shop" element={<PageTransition><ShopPage /></PageTransition>} />
          <Route path="/profile" element={<PageTransition><ProfilePage /></PageTransition>} />
          <Route path="/leaderboard" element={<PageTransition><LeaderboardPage /></PageTransition>} />
          <Route path="/achievements" element={<PageTransition><AchievementsPage /></PageTransition>} />
          <Route path="/settings" element={<PageTransition><SettingsPage /></PageTransition>} />
          <Route path="/history" element={<PageTransition><HistoryPage /></PageTransition>} />
          <Route path="/analysis/:id" element={<PageTransition><AnalysisPage /></PageTransition>} />
          <Route path="/welcome" element={<PageTransition><WelcomePage /></PageTransition>} />
          <Route path="*" element={<PageTransition><HomePage /></PageTransition>} />
        </Routes>
      </AnimatePresence>
      <Toast />
      <ConfirmDialog />
      <footer style={{ borderTop: '1px solid var(--border)', padding: '18px 0', marginTop: 'auto' }}>
        <div className="row-between wrap" style={{ width: 'min(1280px, 100% - 40px)', margin: '0 auto', gap: 10 }}>
          <span className="tiny faint">Ultimate Chess · built with chess.js, Stockfish and Socket.IO</span>
          <span className="tiny faint">No real-money purchases · All cosmetics earned in-game</span>
        </div>
      </footer>
    </div>
  );
}
