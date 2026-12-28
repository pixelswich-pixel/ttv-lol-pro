import workerScriptURL from "url:../page/worker.ts";
import browser, { Storage } from "webextension-polyfill";
import findChannelFromTwitchTvUrl from "../common/ts/findChannelFromTwitchTvUrl";
import generateRandomString from "../common/ts/generateRandomString";
import isChannelWhitelisted from "../common/ts/isChannelWhitelisted";
import isChromium from "../common/ts/isChromium";
import Logger from "../common/ts/Logger";
import { getStreamStatus, setStreamStatus } from "../common/ts/streamStatus";
import type { PageState } from "../page/types";
import store from "../store";
import type { State } from "../store/types";
import { MessageType } from "../types";

const logger = new Logger("Content");
const performanceNavigationEntry =
  performance.getEntriesByType("navigation")[0];
if (performanceNavigationEntry) {
  logger.log(
    `Content script running (injected after ${(
      performance.now() - performanceNavigationEntry.startTime
    ).toFixed(0)}ms since navigation start).`
  );
} else {
  logger.log("Content script running.");
}

const broadcastChannelName = `TLP_${generateRandomString(32)}`;
const broadcastChannel = new BroadcastChannel(broadcastChannelName);

if (store.readyState === "complete") onStoreLoad();
else store.addEventListener("load", onStoreLoad);
store.addEventListener("change", onStoreChange);

browser.runtime.onMessage.addListener(onBackgroundMessage);
broadcastChannel.addEventListener("message", onPageMessage);

// Pass parameters to the page script.
document.documentElement.dataset.tlpParams = JSON.stringify({
  isChromium,
  workerScriptURL, // src/page/worker.ts
  broadcastChannelName,
});

function onStoreLoad() {
  // Send store state to page script and worker script(s).
  const state = JSON.parse(JSON.stringify(store.state));
  broadcastChannel.postMessage({
    type: MessageType.PageScriptMessage,
    message: {
      type: MessageType.GetStoreStateResponse,
      state,
    },
  });
  broadcastChannel.postMessage({
    type: MessageType.WorkerScriptMessage,
    message: {
      type: MessageType.GetStoreStateResponse,
      state,
    },
  });
  // Clear stats for stream on page load/reload.
  const channelName = findChannelFromTwitchTvUrl(location.href);
  clearStats(channelName);
}

/**
 * Clear stats for stream on page load/reload.
 * @param channelName
 * @param delayMs
 * @returns
 */
async function clearStats(channelName: string | null, delayMs?: number) {
  if (!channelName) return;
  if (delayMs) await new Promise(resolve => setTimeout(resolve, delayMs));
  const channelNameLower = channelName.toLowerCase();
  if (store.state.streamStatuses.hasOwnProperty(channelNameLower)) {
    delete store.state.streamStatuses[channelNameLower];
  }
  logger.log(`Cleared stats for channel '${channelNameLower}'.`);
}

function onStoreChange(changes: Record<string, Storage.StorageChange>) {
  const changedKeys = Object.keys(changes) as (keyof State)[];
  // This is mainly to reduce the amount of messages sent to the page script.
  // (Also to reduce the number of console logs.)
  const ignoredKeys: (keyof State)[] = [
    "dnsResponses",
    "openedTwitchTabs",
    "streamStatuses",
    "videoWeaverUrlsByChannel",
  ];
  if (changedKeys.every(key => ignoredKeys.includes(key))) return;
  logger.log("Store changed:", changes);
  broadcastChannel.postMessage({
    type: MessageType.PageScriptMessage,
    message: {
      type: MessageType.GetStoreStateResponse,
      state: JSON.parse(JSON.stringify(store.state)),
    },
  });
}

function onBackgroundMessage(message: any): undefined {
  if (!message || !message.type) return;

  if (
    [
      MessageType.EnableFullModeResponse,
      MessageType.DisableFullModeResponse,
    ].includes(message.type)
  ) {
    // Forward to page script and worker script(s).
    broadcastChannel.postMessage({
      type: MessageType.PageScriptMessage,
      message,
    });
    broadcastChannel.postMessage({
      type: MessageType.WorkerScriptMessage,
      message,
    });
  }
}

async function onPageMessage(event: MessageEvent) {
  if (!event.data || event.data.type !== MessageType.ContentScriptMessage) {
    return;
  }

  const { message } = event.data;
  if (!message) return;

  if (
    [
      MessageType.EnableFullMode,
      MessageType.DisableFullMode,
      MessageType.UsherResponse,
    ].includes(message.type)
  ) {
    // Forward to background script.
    try {
      browser.runtime.sendMessage(message);
    } catch (error) {
      logger.error(`Failed to send '${message.type}' message:`, error);
    }
    return;
  }

  if (store.readyState !== "complete") {
    // Wait for the store to be loaded.
    await new Promise<void>(resolve => {
      const listener = () => {
        store.removeEventListener("load", listener);
        resolve();
      };
      store.addEventListener("load", listener);
    });
  }

  if (message.type === MessageType.GetStoreState) {
    const state = JSON.parse(JSON.stringify(store.state));
    const from: PageState["scope"] | undefined = message.from;
    if (from !== "worker") {
      broadcastChannel.postMessage({
        type: MessageType.PageScriptMessage,
        message: {
          type: MessageType.GetStoreStateResponse,
          state,
        },
      });
    }
    if (from !== "page") {
      broadcastChannel.postMessage({
        type: MessageType.WorkerScriptMessage,
        message: {
          type: MessageType.GetStoreStateResponse,
          state,
        },
      });
    }
  }
  // ---
  else if (message.type === MessageType.ChannelSubStatusChange) {
    const { channelNameLower, wasSubscribed, isSubscribed } = message;
    const isWhitelisted = isChannelWhitelisted(channelNameLower);
    logger.log("Channel subscription status changed:", {
      channelNameLower,
      wasSubscribed,
      isSubscribed,
      isWhitelisted,
    });
    const currentChannelNameLower = findChannelFromTwitchTvUrl(
      location.href
    )?.toLowerCase();
    if (store.state.whitelistChannelSubscriptions && channelNameLower != null) {
      if (!wasSubscribed && isSubscribed) {
        store.state.activeChannelSubscriptions.push(channelNameLower);
        // Add to whitelist.
        if (!isWhitelisted) {
          store.state.whitelistedChannels.push(channelNameLower);
          logger.log(`Added '${channelNameLower}' to whitelist.`);
          if (channelNameLower === currentChannelNameLower) {
            location.reload();
          }
        }
      } else if (wasSubscribed && !isSubscribed) {
        store.state.activeChannelSubscriptions =
          store.state.activeChannelSubscriptions.filter(
            channel => channel.toLowerCase() !== channelNameLower
          );
        // Remove from whitelist.
        if (isWhitelisted) {
          store.state.whitelistedChannels =
            store.state.whitelistedChannels.filter(
              channel => channel.toLowerCase() !== channelNameLower
            );
          logger.log(`Removed '${channelNameLower}' from whitelist.`);
          if (channelNameLower === currentChannelNameLower) {
            location.reload();
          }
        }
      }
    }
  }
  // ---
  else if (message.type === MessageType.ClearStats) {
    clearStats(message.channelName, 2000);
  }
  // ---
  else if (message.type === MessageType.ExtensionError) {
    const channelName = findChannelFromTwitchTvUrl(location.href);
    if (!channelName) return;
    const streamStatus = getStreamStatus(channelName);
    setStreamStatus(channelName, {
      ...(streamStatus ?? { proxied: false }),
      reason: message.errorMessage,
    });
  }
}
