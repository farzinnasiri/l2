import { prepareOpenAILiveWebRtc } from '@l2/platform/audio/openai-live-webrtc';
import { speakingUnavailable, type PrepareLiveSpeaking } from './live-speaking-contract';

export const prepareLiveSpeaking: PrepareLiveSpeaking = async options => {
  if (typeof RTCPeerConnection !== 'function' || !navigator.mediaDevices?.getUserMedia) {
    throw speakingUnavailable('This browser can’t open a live microphone connection.');
  }
  const transport = await prepareOpenAILiveWebRtc({ ...options, audioElement: new Audio(), onLocalLevel: () => {} });
  let closing = false;
  return {
    ...transport,
    sendClose() {
      if (closing) return;
      closing = true;
      void transport.setMuted(true).catch(() => { /* Local input is already disabled. */ });
      transport.sendClose();
    },
  };
};

export function watchSpeakingBackground(onBackground: () => void) {
  let timeout: ReturnType<typeof setTimeout>;
  function refresh() {
    clearTimeout(timeout);
    if (document.visibilityState === 'hidden') timeout = setTimeout(onBackground, 30_000);
  }
  document.addEventListener('visibilitychange', refresh);
  refresh();
  return () => { clearTimeout(timeout); document.removeEventListener('visibilitychange', refresh); };
}
