/**
 * What people say to open the skill. It can't be "open azan", because Amazon doesn't allow
 * launch words such as "open" in an invocation name.
 * https://developer.amazon.com/docs/alexa/custom-skills/choose-the-invocation-name-for-a-custom-skill.html
 */
export const INVOCATION_NAME = 'azan caller';

/** Amazon requires the pause and resume intents in every skill that plays audio. */
const BUILT_IN_INTENTS = [
  'AMAZON.PauseIntent',
  'AMAZON.ResumeIntent',
  'AMAZON.StopIntent',
  'AMAZON.CancelIntent',
  'AMAZON.HelpIntent',
  'AMAZON.FallbackIntent',
  'AMAZON.NavigateHomeIntent',
];

export const ENGLISH_VOICE_MODEL = {
  interactionModel: {
    languageModel: {
      invocationName: INVOCATION_NAME,
      intents: [
        {
          name: 'NextPrayerIntent',
          slots: [],
          samples: [
            'when is the next prayer',
            'when the next prayer is',
            'what is the next prayer',
            'what time is the next prayer',
            'when is the next azan',
          ],
        },
        ...BUILT_IN_INTENTS.map((name) => ({ name, samples: [] })),
      ],
      types: [],
    },
  },
};
