import { Routes, Route, Navigate } from 'react-router-dom';
import Entry from './pages/Entry';
import ReadyPage from './pages/ReadyPage';
import VoteRound1 from './pages/VoteRound1';
import Wait from './pages/Wait';
import Round1Results from './pages/Round1Results';
import GroupSubmit from './pages/GroupSubmit';
import Round2 from './pages/Round2';
import Admin from './pages/Admin';
import BigScreen from './pages/BigScreen';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Entry />} />
      <Route path="/ready" element={<ReadyPage />} />
      <Route path="/vote/1" element={<VoteRound1 />} />
      <Route path="/wait/:round" element={<Wait />} />
      <Route path="/results/1" element={<Round1Results />} />
      <Route path="/round2" element={<Round2 />} />
      <Route path="/group-submit" element={<GroupSubmit />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/big-screen" element={<BigScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
