/* Test only (tests/browser.test.js): hands every block of audio it receives, with its exact
   sample frame, to the page. */
registerProcessor('tap', class extends AudioWorkletProcessor {
  process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage([currentFrame, ch.slice()]); return true; }
});
