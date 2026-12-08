export function formatLongDate(date = new Date()): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long"
  }).format(date);
}

export function formatShortDate(value: string): string {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric"
  }).format(date);
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "夜深了";
  if (hour < 11) return "早上好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  return "晚上好";
}

let speechRequest = 0;
let cachedVoices: SpeechSynthesisVoice[] = [];
let activeAudio: HTMLAudioElement | null = null;

export function primeSpeechVoices(): void {
  if (!("speechSynthesis" in window)) return;
  const speech = window.speechSynthesis;
  const refresh = () => {
    cachedVoices = speech.getVoices();
  };
  refresh();
  speech.addEventListener("voiceschanged", refresh);
}

function chooseEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const preferredNames = [
    "Google US English",
    "Samantha",
    "Ava",
    "Allison",
    "Alex",
    "Microsoft Aria",
    "Microsoft Jenny",
    "Microsoft Guy",
    "Microsoft Zira",
    "Microsoft David"
  ];
  const americanVoices = voices.filter(
    (voice) => voice.lang.toLowerCase().replace("_", "-") === "en-us"
  );
  return (
    americanVoices.find((voice) =>
      preferredNames.some((name) => voice.name.toLowerCase().includes(name.toLowerCase()))
    ) ??
    americanVoices.find((voice) => voice.localService) ??
    americanVoices[0]
  );
}

export function speakWord(word: string): void {
  if (!("speechSynthesis" in window)) return;
  const request = ++speechRequest;
  const speech = window.speechSynthesis;
  speech.cancel();

  const utterance = new SpeechSynthesisUtterance(word);
  const voice = chooseEnglishVoice(
    cachedVoices.length ? cachedVoices : speech.getVoices()
  );
  if (voice) utterance.voice = voice;
  utterance.lang = "en-US";
  utterance.rate = 0.92;
  utterance.pitch = 1;
  utterance.volume = 1;
  utterance.onerror = () => {
    // A cancelled request is expected when the user quickly clicks another word.
  };

  if (speech.paused) speech.resume();
  // Safari/iOS PWA only permits speech while the click's user activation is alive.
  if (request === speechRequest) speech.speak(utterance);
}

export function playWordPronunciation(word: string): void {
  const request = ++speechRequest;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = "";
    activeAudio = null;
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();

  if (!navigator.onLine) {
    speakWord(word);
    return;
  }

  const audio = new Audio(
    `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=2`
  );
  activeAudio = audio;
  audio.preload = "auto";
  let fellBack = false;
  let timeout = 0;

  const fallback = () => {
    if (fellBack || request !== speechRequest) return;
    fellBack = true;
    window.clearTimeout(timeout);
    speakWord(word);
  };

  audio.addEventListener("playing", () => window.clearTimeout(timeout), { once: true });
  audio.addEventListener("error", fallback, { once: true });
  audio.addEventListener(
    "ended",
    () => {
      if (activeAudio === audio) activeAudio = null;
    },
    { once: true }
  );
  timeout = window.setTimeout(() => {
    if (!audio.currentTime && request === speechRequest) fallback();
  }, 3500);
  void audio.play().catch(fallback);
}

export function moveInArray<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
