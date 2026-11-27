export type NightSubmissionStatus = 'accepted' | 'rejected' | 'unconfirmed' | 'unsent';

export async function submitNightChoices<Choice, Response>(
  choices: readonly Choice[],
  send: (choice: Choice) => Promise<Response>,
  isCurrent: (response?: Response) => boolean,
  accept: (response: Response) => void,
  rejected: (error: unknown) => boolean = () => false,
) {
  const statuses: NightSubmissionStatus[] = choices.map(() => 'unsent');
  for (const [index, choice] of choices.entries()) {
    if (!isCurrent()) return { statuses, complete: false };
    try {
      const response = await send(choice);
      if (!isCurrent(response)) {
        statuses[index] = 'unconfirmed';
        return { statuses, complete: false };
      }
      accept(response);
      statuses[index] = 'accepted';
    } catch (error) {
      statuses[index] = rejected(error) ? 'rejected' : 'unconfirmed';
      return { statuses, complete: false, error };
    }
  }
  return { statuses, complete: true };
}
