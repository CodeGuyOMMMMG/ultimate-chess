import { useApp } from '../stores/app';
import { useSettings } from '../stores/settings';
import { useDialog } from '../stores/dialog';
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

export function ConfirmDialog() {
  const { message, confirmLabel, cancelLabel, respond } = useDialog();
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          className="modal-backdrop"
          style={{ zIndex: 95 }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => respond(false)}
        >
          <motion.div
            className="card card-pad"
            style={{ width: 'min(400px, 100%)', textAlign: 'center' }}
            initial={{ scale: 0.9, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 30, marginBottom: 8 }}>⚠️</div>
            <h3 style={{ fontSize: 18, marginBottom: 6 }}>Are you sure?</h3>
            <p className="muted small" style={{ marginTop: 0, marginBottom: 18, lineHeight: 1.6 }}>{message}</p>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn stretch" onClick={() => respond(false)}>{cancelLabel}</button>
              <button className="btn btn-danger stretch" onClick={() => respond(true)}>{confirmLabel}</button>
            </div>
          </motion.div>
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
