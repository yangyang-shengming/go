// 用裝置內建的中文語音唸題目，不連外部服務。沒有中文語音就不顯示按鈕。
const synth = globalThis.speechSynthesis;
const voice = () => synth?.getVoices().find(({ lang }) => /^zh[-_](TW|Hant)/i.test(lang)) ?? synth?.getVoices().find(({ lang }) => /^zh/i.test(lang));

export const canSpeak = () => Boolean(voice());
export function whenVoice(callback) {
  if (canSpeak()) callback();
  synth?.addEventListener?.('voiceschanged', () => canSpeak() && callback(), { once: true });
}
export function speak(text) {
  if (!canSpeak()) return;
  synth.cancel();
  const line = new SpeechSynthesisUtterance(text);
  line.voice = voice();
  line.lang = line.voice.lang;
  line.rate = 0.9;
  synth.speak(line);
}
export const hush = () => synth?.cancel();
