// `lab ui`'s `storesExchange` state (`../uiKit.ts` `Steps`): at the chest, both stores full, an item of the stash
// dragged by the mouse onto an item of the inventory exchanges the two (`../uiExchange.ts`, #1144).
import { closeExchange, EXCHANGE_PLANT, exchangeByDrag, openExchange } from '../uiExchange';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 34,
  open: (lab) => openExchange(lab, false),
  close: closeExchange,
  check: exchangeByDrag,
  canary: caught(EXCHANGE_PLANT),
};
export default STATE;
