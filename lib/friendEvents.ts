const FRIEND_CHANGE = 'scriptural:friend-change';

// The bell loads its own list, so it needs telling when a request is answered elsewhere on the page.
export function announceFriendChange() {
  window.dispatchEvent(new Event(FRIEND_CHANGE));
}

export function onFriendChange(listener: () => void): () => void {
  window.addEventListener(FRIEND_CHANGE, listener);
  return () => window.removeEventListener(FRIEND_CHANGE, listener);
}
