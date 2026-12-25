// Wire format of the lobby: one socket per open game, for who is online, where friends are, and invitations.
// Shared by the server (mp/src/lobby.ts) and the client (social.ts).

/** where someone is: 0 in the lobby, 1 in a run, 2 in a co-op run, 3 waiting in a co-op room */
export interface Where {
  s: 0 | 1 | 2 | 3;
  /** the world, as a play code */
  w?: number;
  /** the room they wait in (told to friends only) */
  r?: string;
}
export interface Lists {
  id: string;
  friends: string[];
  in: string[];
  out: string[];
  /** may hand out gifts */
  admin?: boolean;
}
/** by lower-case name: where they are, or null when offline; seen: when they were last here (friends only) */
export type Seen = Record<string, { at: Where | null; seen?: number }>;

export type LobbyC =
  /** who this is (no token: a guest); sent again whenever the friend lists may have changed. poke: whose lists changed with it */
  | { k: 'hi'; token?: string; at: Where; poke?: string }
  | { k: 'at'; at: Where }
  | { k: 'who'; q: number; names: string[] }
  | { k: 'inv'; to: string; r: string; w: number }
  | { k: 'no'; to: string }
  /** something was put into these people's mail: friends', or anyone's for the developer */
  | { k: 'mail'; to: string[] };
export type LobbyS =
  | { k: 'hi'; n: number; me: Lists | null; s: Seen }
  /** how many are online */
  | { k: 'n'; n: number }
  /** a friend came, went or moved */
  | { k: 'st'; s: Seen }
  | { k: 'who'; q: number; s: Seen }
  /** this account's friend lists changed: say hi again */
  | { k: 'fr' }
  | { k: 'inv'; from: string; r: string; w: number }
  /** what became of an invitation */
  | { k: 'sent'; to: string; ok: boolean }
  | { k: 'no'; from: string }
  /** look into the mail */
  | { k: 'mail' };

/** the client says this now and then; the server answers it without waking up */
export const BEAT = 'p', BEAT_BACK = 'q', BEAT_MS = 25_000;
/** silent for longer than this (a hidden tab beats once a minute): not here any more */
export const GONE_MS = 150_000;
export const ID_OK = /^[a-z0-9_]{3,16}$/;
