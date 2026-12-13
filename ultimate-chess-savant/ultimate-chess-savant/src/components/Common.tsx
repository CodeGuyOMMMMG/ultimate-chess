import { useApp } from '../stores/app';
import { useSettings } from '../stores/settings';
import { useEffect } from 'react';
import { sound } from '../lib/sound';
import { AnimatePresence, motion } from 'framer-motion';

export function Toast() {
  const { toast } = useApp();
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.text}
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.97 }}
          className={`toast toast-${toast.kind || 'info'}`}
        >
          {toast.text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Keeps the procedural sound engine in sync with audio settings, and starts the
// generative background music after the first user gesture (browsers require it).
export function AudioSync() {
  const { settings } = useSettings();
  useEffect(() => {
    sound.configure({
      pack: settings.soundPack,
      volume: settings.soundVolume,
      musicVolume: settings.musicVolume,
      muted: settings.muted,
    });
  }, [settings.soundPack, settings.soundVolume, settings.musicVolume, settings.muted]);

  useEffect(() => {
    if (settings.muted || settings.musicVolume <= 0) {
      sound.stopMusic();
      return;
    }
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      sound.startMusic('menu');
      document.removeEventListener('pointerdown', start);
    };
    document.addEventListener('pointerdown', start);
    return () => document.removeEventListener('pointerdown', start);
  }, [settings.muted, settings.musicVolume]);
  return null;
}
