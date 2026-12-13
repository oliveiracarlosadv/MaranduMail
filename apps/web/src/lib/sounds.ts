import { getSettings } from './settings';

let ctx: AudioContext | null = null;

/**
 * Som de vento ("vush") ao enviar um e-mail. Gerado na hora (ruído filtrado),
 * sem arquivo de áudio: cerca de 1 segundo, volume baixo.
 */
export function playWind(): void {
  try {
    ctx ??= new AudioContext();
    const ac = ctx;
    if (ac.state === 'suspended') void ac.resume();
    const dur = 1.1;
    const t0 = ac.currentTime + 0.02;
    const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
    const data = buffer.getChannelData(0);
    // Ruído "rosa" simples: mais grave e macio que o ruído branco.
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < data.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      data[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    // O filtro sobe e desce: a rajada de vento passando.
    const band = ac.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.2;
    band.frequency.setValueAtTime(350, t0);
    band.frequency.exponentialRampToValueAtTime(1800, t0 + dur * 0.45);
    band.frequency.exponentialRampToValueAtTime(500, t0 + dur);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    // Leve passagem da esquerda para a direita.
    const pan = ac.createStereoPanner();
    pan.pan.setValueAtTime(-0.6, t0);
    pan.pan.linearRampToValueAtTime(0.6, t0 + dur);
    src.connect(band).connect(gain).connect(pan).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur);
  } catch {
    // Sem áudio disponível: o envio segue normalmente, só sem o som.
  }
}

/** Toca o som de envio se estiver ligado em Configurações. */
export async function playSentSound(): Promise<void> {
  if ((await getSettings()).sendSound) playWind();
}
