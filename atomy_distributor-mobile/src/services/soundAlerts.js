import { Platform, Vibration } from 'react-native';

let Notifications = null;
if (Platform.OS !== 'web') {
  try {
    Notifications = require('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch {}
}

let sharedAudioCtx = null;
let audioUnlocked = false;

function getAudioContext() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  if (!audioUnlocked && typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
    return null;
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioContextClass();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  const unlockAudio = () => {
    try {
      audioUnlocked = true;
      if (!sharedAudioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) sharedAudioCtx = new AudioContextClass();
      }
      if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().then(() => {
          ['click', 'keydown', 'touchend'].forEach((ev) => {
            window.removeEventListener(ev, unlockAudio, true);
          });
        }).catch(() => {});
      } else if (sharedAudioCtx && sharedAudioCtx.state === 'running') {
        ['click', 'keydown', 'touchend'].forEach((ev) => {
          window.removeEventListener(ev, unlockAudio, true);
        });
      }
    } catch {}
  };
  ['click', 'keydown', 'touchend'].forEach((ev) => {
    window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
  });
}

export async function initNotificationPermissions() {
  try {
    if (Platform.OS !== 'web' && Notifications) {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        await Notifications.requestPermissionsAsync();
      }
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('orders', {
          name: 'New Order Alerts',
          importance: Notifications.AndroidImportance.MAX,
          sound: 'default',
          vibrationPattern: [0, 250, 150, 250],
          lightColor: '#1E3A8A',
        });
      }
    } else if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'default'
    ) {
      window.Notification.requestPermission().catch(() => {});
    }
  } catch {}
}

export async function playOrderAlertSound(volume = 0.9) {
  try {
    if (Platform.OS !== 'web') {
      Vibration.vibrate([180, 80, 220]);
      return;
    }

    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {}
    }

    const masterGain = ctx.createGain();
    const safeVol = Math.max(0.2, Math.min(volume, 1.0));
    masterGain.gain.setValueAtTime(safeVol, ctx.currentTime);
    masterGain.connect(ctx.destination);

    const notes = [
      { freq: 659.25, time: 0.0, dur: 0.55 },
      { freq: 830.61, time: 0.12, dur: 0.55 },
      { freq: 987.77, time: 0.24, dur: 0.6 },
      { freq: 1318.51, time: 0.36, dur: 0.95 },
      { freq: 830.61, time: 0.55, dur: 0.45 },
      { freq: 987.77, time: 0.67, dur: 0.5 },
      { freq: 1318.51, time: 0.79, dur: 0.55 },
      { freq: 1661.22, time: 0.91, dur: 1.1 },
    ];

    notes.forEach(({ freq, time, dur }) => {
      const osc = ctx.createOscillator();
      const oscHarmonic = ctx.createOscillator();
      const noteGain = ctx.createGain();

      const startTime = ctx.currentTime + time;
      const stopTime = startTime + dur;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      oscHarmonic.type = 'sine';
      oscHarmonic.frequency.setValueAtTime(freq * 2, startTime);

      noteGain.gain.setValueAtTime(0, startTime);
      noteGain.gain.linearRampToValueAtTime(0.6, startTime + 0.02);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, stopTime);

      osc.connect(noteGain);
      oscHarmonic.connect(noteGain);
      noteGain.connect(masterGain);

      osc.start(startTime);
      oscHarmonic.start(startTime);
      osc.stop(stopTime);
      oscHarmonic.stop(stopTime);
    });

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([180, 80, 220]);
    }
  } catch {}
}

export async function triggerNewOrderNotification(order) {
  const orderId = order?.orderId || order?.id || 'New Order';
  const customer = order?.customerName || order?.customerEmail || 'Customer';
  const amount = Number(order?.totalAmount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  await playOrderAlertSound(0.95);

  try {
    if (Platform.OS !== 'web' && Notifications) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `New Order #${orderId}`,
          body: `${customer} placed an order of ₹ ${amount}`,
          sound: 'default',
          data: { orderId },
        },
        trigger: null,
      });
    } else if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      new window.Notification(`New Order #${orderId}`, {
        body: `${customer} placed an order of ₹ ${amount}`,
      });
    }
  } catch {}
}
