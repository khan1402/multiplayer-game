// Web Audio API sound effects module
let audioContext = null;
let audioEnabled = false;

// Initialize audio context (must be called on user gesture)
export function initAudio() {
  if (audioEnabled && audioContext) {
    return; // Already initialized
  }

  try {
    // Create or resume AudioContext
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    
    audioEnabled = true;
    console.log('[AUDIO] Audio context initialized');
  } catch (error) {
    console.error('[AUDIO] Failed to initialize audio:', error);
    audioEnabled = false;
  }
}

// Play a synthesized sound effect
export function playSfx(name) {
  if (!audioEnabled || !audioContext) {
    return; // Audio not initialized or not enabled
  }

  try {
    switch (name) {
      case 'start':
        playStartSound();
        break;
      case 'coin':
        playCoinSound();
        break;
      case 'boost':
        playBoostSound();
        break;
      case 'slow':
        playSlowSound();
        break;
      case 'tick':
        playTickSound();
        break;
      case 'final':
        playFinalSound();
        break;
      default:
        console.warn('[AUDIO] Unknown sound:', name);
    }
  } catch (error) {
    console.error('[AUDIO] Error playing sound:', error);
  }
}

// Helper: Create a tone with envelope
function createTone(frequency, duration, type = 'sine', envelope = null) {
  if (!audioContext) return;

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.type = type;
  oscillator.frequency.value = frequency;

  // Default envelope: quick attack, short sustain, quick release
  const now = audioContext.currentTime;
  const defaultEnvelope = envelope || {
    attack: 0.01,
    sustain: 0.1,
    release: 0.1
  };

  gainNode.gain.setValueAtTime(0, now);
  gainNode.gain.linearRampToValueAtTime(0.3, now + defaultEnvelope.attack);
  gainNode.gain.linearRampToValueAtTime(0.2, now + defaultEnvelope.attack + defaultEnvelope.sustain);
  gainNode.gain.linearRampToValueAtTime(0, now + defaultEnvelope.attack + defaultEnvelope.sustain + defaultEnvelope.release);

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.start(now);
  oscillator.stop(now + defaultEnvelope.attack + defaultEnvelope.sustain + defaultEnvelope.release);
}

// Start sound: 2 quick rising tones
function playStartSound() {
  const now = audioContext.currentTime;
  
  // First tone: rising
  const osc1 = audioContext.createOscillator();
  const gain1 = audioContext.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(440, now);
  osc1.frequency.linearRampToValueAtTime(660, now + 0.1);
  gain1.gain.setValueAtTime(0, now);
  gain1.gain.linearRampToValueAtTime(0.3, now + 0.01);
  gain1.gain.linearRampToValueAtTime(0, now + 0.1);
  osc1.connect(gain1);
  gain1.connect(audioContext.destination);
  osc1.start(now);
  osc1.stop(now + 0.1);
  
  // Second tone: higher, rising
  const osc2 = audioContext.createOscillator();
  const gain2 = audioContext.createGain();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(660, now + 0.1);
  osc2.frequency.linearRampToValueAtTime(880, now + 0.2);
  gain2.gain.setValueAtTime(0, now + 0.1);
  gain2.gain.linearRampToValueAtTime(0.3, now + 0.11);
  gain2.gain.linearRampToValueAtTime(0, now + 0.2);
  osc2.connect(gain2);
  gain2.connect(audioContext.destination);
  osc2.start(now + 0.1);
  osc2.stop(now + 0.2);
}

// Coin sound: quick "ding"
function playCoinSound() {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  
  osc.type = 'sine';
  osc.frequency.setValueAtTime(800, now);
  osc.frequency.linearRampToValueAtTime(1000, now + 0.05);
  
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.25, now + 0.01);
  gain.gain.linearRampToValueAtTime(0, now + 0.08);
  
  osc.connect(gain);
  gain.connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + 0.08);
}

// Boost sound: short "whoosh" (descending pitch)
function playBoostSound() {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(600, now);
  osc.frequency.exponentialRampToValueAtTime(300, now + 0.15);
  
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.2, now + 0.02);
  gain.gain.linearRampToValueAtTime(0, now + 0.15);
  
  osc.connect(gain);
  gain.connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

// Slow sound: "icy" tone (lower, slightly longer)
function playSlowSound() {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(200, now);
  osc.frequency.linearRampToValueAtTime(150, now + 0.2);
  
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.25, now + 0.02);
  gain.gain.linearRampToValueAtTime(0.15, now + 0.1);
  gain.gain.linearRampToValueAtTime(0, now + 0.2);
  
  osc.connect(gain);
  gain.connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + 0.2);
}

// Tick sound: short beep for countdown
function playTickSound() {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  
  osc.type = 'sine';
  osc.frequency.value = 600;
  
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.2, now + 0.01);
  gain.gain.linearRampToValueAtTime(0, now + 0.1);
  
  osc.connect(gain);
  gain.connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}

// Final sound: slightly longer beep at 1 second
function playFinalSound() {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  
  osc.type = 'sine';
  osc.frequency.setValueAtTime(400, now);
  osc.frequency.linearRampToValueAtTime(300, now + 0.2);
  
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.3, now + 0.02);
  gain.gain.linearRampToValueAtTime(0.2, now + 0.1);
  gain.gain.linearRampToValueAtTime(0, now + 0.2);
  
  osc.connect(gain);
  gain.connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + 0.2);
}
