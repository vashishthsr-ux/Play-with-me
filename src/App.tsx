import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProfileProvider } from '@/core/profile';
import { SoundProvider } from '@/core/sound';
import { LudoGame } from '@/games/ludo/LudoGame';
import { HubHome } from '@/pages/HubHome';
import { HowToPlayLudo } from '@/pages/HowToPlayLudo';
import { PrivacyPolicy } from '@/pages/PrivacyPolicy';
import { Terms } from '@/pages/Terms';

export function App() {
  return (
    <ProfileProvider>
      <SoundProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HubHome />} />
            <Route path="/games/ludo" element={<LudoGame />} />
            <Route path="/ludo" element={<LudoGame />} />
            <Route path="/how-to-play-ludo" element={<HowToPlayLudo />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SoundProvider>
    </ProfileProvider>
  );
}

export default App;
