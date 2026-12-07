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

function waitForEnglishVoices(): Promise<SpeechSynthesisVoice[]> {
  const speech = window.speechSynthesis;
  const current = speech.getVoices();
  if (current.length) return Promise.resolve(current);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      speech.removeEventListener("voiceschanged", finish);
      resolve(speech.getVoices());
    };
    speech.addEventListener("voiceschanged", finish, { once: true });
    window.setTimeout(finish, 500);
  });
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

export async function speakWord(word: string): Promise<void> {
  if (!("speechSynthesis" in window)) return;
  const request = ++speechRequest;
  const speech = window.speechSynthesis;
  speech.cancel();

  const voices = await waitForEnglishVoices();
  if (request !== speechRequest) return;

  const utterance = new SpeechSynthesisUtterance(word);
  const voice = chooseEnglishVoice(voices);
  if (voice) utterance.voice = voice;
  utterance.lang = "en-US";
  utterance.rate = 0.92;
  utterance.pitch = 1;
  utterance.volume = 1;
  utterance.onerror = () => {
    // A cancelled request is expected when the user quickly clicks another word.
  };

  if (speech.paused) speech.resume();
  window.setTimeout(() => {
    if (request === speechRequest) speech.speak(utterance);
  }, 30);
}

export function moveInArray<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
