import { Mutex } from "async-mutex";
import type { State } from "../store/types";
import { MessageType, ProxyRequestType } from "../types";

export type SendMessageFn = (message: any) => void;
export type SendMessageAndWaitForResponseFn = (
  scope: "page" | "worker",
  message: any,
  responseMessageType: MessageType,
  responseTimeout?: number
) => Promise<any>;

export interface PageState {
  params: any;
  isChromium: boolean;
  scope: "page" | "worker";
  state?: State;
  requestTypeMutexes: Record<ProxyRequestType, Mutex>;
  twitchWorkers: Worker[];
  sendMessageToContentScript: SendMessageFn;
  sendMessageToContentScriptAndWaitForResponse: SendMessageAndWaitForResponseFn;
  sendMessageToPageScript: SendMessageFn;
  sendMessageToPageScriptAndWaitForResponse: SendMessageAndWaitForResponseFn;
  sendMessageToWorkerScripts: SendMessageFn;
  sendMessageToWorkerScriptsAndWaitForResponse: SendMessageAndWaitForResponseFn;
}

export interface UsherManifest {
  channelName: string | null;
  assignedMap: Map<string, string>; // E.g. "720p60" -> "https://video-weaver.fra02.hls.ttvnw.net/v1/playlist/..."
  replacementMap: Map<string, string> | null; // Same as above, but with new URLs.
  consecutiveAdResponses: number; // Used to avoid infinite loops.
  consecutiveAdCooldown: number; // Used to avoid infinite loops.
  nextBackupSearchTimestamp: number; // Used to avoid searching for an ad-free stream too often.
  recording: Recording | null; // Only set during ads and when they are announced.
  deleted: boolean; // Deletion flag for cleanup.
}

/**
 * Recording (VOD) of the ongoing stream, played instead of ads.
 */
export interface Recording {
  assignedMap: Promise<Map<string, string> | null>; // Same as `UsherManifest.assignedMap`.
  mediaSequence: number | null; // Media sequence number of the first replaced ad segment.
  startIndex: number | null; // Index of the first segment of the recording to play.
}

export interface PlaybackAccessToken {
  value: string;
  signature: string;
  authorization: {
    isForbidden: boolean;
    forbiddenReasonCode: string;
  };
  __typename: string;
}
