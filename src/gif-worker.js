import { GifSession } from './gif-encode.js';
let session;
self.onmessage = ({ data }) => {
  try {
    if (data.type === 'start') {
      session = new GifSession(data);
      self.postMessage({ ready: true });
    } else if (data.type === 'frame') {
      if (!session) throw Error('Encoder não iniciado.');
      self.postMessage(session.add(data.frame));
    } else if (data.type === 'finish') {
      if (!session) throw Error('Encoder não iniciado.');
      const bytes = session.finish();
      session = null;
      self.postMessage({ bytes }, [bytes.buffer]);
    } else throw Error('Mensagem GIF desconhecida.');
  } catch (error) {
    session = null;
    self.postMessage({ error: error.message });
  }
};
