import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clickerNavigationActionFromInput,
  createPresentationCommandBuffer,
  selectActivePresenterMedia,
} from './studioClickerRuntime.ts';

test('all supported physical clicker keys share one navigation mapping', () => {
  for (const key of ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'BrowserForward', 'MediaTrackNext'])
    assert.equal(clickerNavigationActionFromInput({ key }), 'next');
  for (const key of ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'BrowserBack', 'MediaTrackPrevious'])
    assert.equal(clickerNavigationActionFromInput({ key }), 'previous');
  assert.equal(clickerNavigationActionFromInput({ code: 'NumpadEnter' }), 'next');
  assert.equal(clickerNavigationActionFromInput({ key: 'Escape' }), null);
});

test('presentation commands wait for the audience readiness handshake and retain order', () => {
  const sent: string[] = [];
  const buffer = createPresentationCommandBuffer((command) => sent.push(command));
  buffer.enqueue('next');
  buffer.enqueue('previous');
  assert.deepEqual(sent, []);
  assert.equal(buffer.pendingCount, 2);
  buffer.markReady();
  assert.deepEqual(sent, ['next', 'previous']);
  buffer.enqueue('fullscreen');
  assert.deepEqual(sent, ['next', 'previous', 'fullscreen']);
  buffer.reset();
  assert.equal(buffer.isReady, false);
  assert.equal(buffer.pendingCount, 0);
});

test('media shortcut keeps the last selected media and otherwise prefers playing media', () => {
  const first = { paused: true };
  const playing = { paused: false };
  const selected = { paused: true };
  assert.equal(selectActivePresenterMedia([first, playing, selected], selected), selected);
  assert.equal(selectActivePresenterMedia([first, playing], selected), playing);
  assert.equal(selectActivePresenterMedia([first], null), first);
  assert.equal(selectActivePresenterMedia([], null), null);
});
