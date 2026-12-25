import type { interfaces } from 'ask-sdk-model';

/**
 * What an Echo with a screen shows during the azan. Every part is optional to Amazon, but it
 * asks for all four or none.
 * https://developer.amazon.com/docs/alexa/custom-skills/audioplayer-interface-reference.html
 */
export function nowPlaying(
  title: string,
  appUrl: string,
): interfaces.audioplayer.AudioItemMetadata {
  return {
    title,
    subtitle: 'OpenAzan',
    art: { sources: [{ url: `${appUrl}/icon-512.png` }] },
    backgroundImage: { sources: [{ url: `${appUrl}/echo-background.png` }] },
  };
}
