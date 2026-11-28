import { useEffect, useState } from 'react';
import { getCompletedCount } from './engine/scoring';
import type { AppSettings, SaveData } from './engine/types';
import { getLevelById } from './levels';
import {
  createDefaultSaveData,
  loadSaveData,
  saveProgressData,
} from './store/persistence';
import { CertificateModal } from './components/CertificateModal';
import { GameView } from './components/GameView';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { SettingsModal } from './components/SettingsModal';

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [activeLevelId, setActiveLevelId] = useState<number | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 1;
      }
    }
    return null;
  });
  const [homeTab, setHomeTab] = useState<'misi' | 'materi' | 'cheatsheet'>('misi');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (saveData.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [saveData.settings.theme]);

  const updateSaveData = (updater: (prev: SaveData) => SaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      saveProgressData(next);
      return next;
    });
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    updateSaveData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleRecordScore = (levelId: number, score: number, stars: 1 | 2 | 3) => {
    updateSaveData((prev) => {
      const existing = prev.scores[levelId];
      const best = Math.max(existing?.best ?? 0, score);
      const bestStars = Math.max(existing?.stars ?? 0, stars) as 0 | 1 | 2 | 3;
      return {
        ...prev,
        scores: {
          ...prev.scores,
          [levelId]: {
            best,
            stars: bestStars,
            completedAt: Date.now(),
          },
        },
      };
    });
  };

  const handleNavigateHome = (tab?: 'misi' | 'materi' | 'cheatsheet') => {
    setActiveLevelId(null);
    if (tab) setHomeTab(tab);
  };

  const completedCount = getCompletedCount(saveData.scores);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      <Navbar
        activeScreen={activeLevelId === null ? 'home' : 'game'}
        activeHomeTab={homeTab}
        onNavigateHome={handleNavigateHome}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCertificate={() => setCertOpen(true)}
        completedCount={completedCount}
        teacherMode={saveData.settings.teacherMode}
      />

      {activeLevelId === null ? (
        <HomeView
          saveData={saveData}
          activeTab={homeTab}
          onTabChange={setHomeTab}
          onStartLevel={(id) => setActiveLevelId(id)}
          onOpenCertificate={() => setCertOpen(true)}
        />
      ) : (
        <GameView
          level={getLevelById(activeLevelId)}
          settings={saveData.settings}
          onBackHome={() => setActiveLevelId(null)}
          onSelectLevel={(id) => setActiveLevelId(id)}
          onRecordScore={handleRecordScore}
          onOpenCertificate={() => setCertOpen(true)}
        />
      )}

      <SettingsModal
        open={settingsOpen}
        saveData={saveData}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onImportSave={(imported) => {
          saveProgressData(imported);
          setSaveData(imported);
        }}
        onResetProgress={() => {
          const fresh = createDefaultSaveData();
          saveProgressData(fresh);
          setSaveData(fresh);
        }}
      />

      <CertificateModal
        open={certOpen}
        saveData={saveData}
        onClose={() => setCertOpen(false)}
      />
    </div>
  );
}
