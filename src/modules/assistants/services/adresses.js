// Où un assistant a le droit de renvoyer la personne après son accord. Un nom d'assistant s'invente, pas son adresse.
const CONNUES = ['claude.ai', 'claude.com', 'chatgpt.com', 'chat.openai.com'];
const ORDINATEUR = ['localhost', '127.0.0.1', '[::1]'];

/** { nom, sur } : adresse à montrer, et vrai si l'on peut lui faire confiance. */
export function lireAdresse(retour) {
  let url;
  try {
    url = new URL(retour);
  } catch {
    return { nom: 'adresse illisible', sur: false };
  }
  const local = ORDINATEUR.includes(url.hostname) && url.protocol === 'http:';
  return { nom: local ? 'une application de cet ordinateur' : url.hostname || url.protocol, sur: local || (url.protocol === 'https:' && CONNUES.includes(url.hostname)) };
}
