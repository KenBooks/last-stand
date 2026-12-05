// `lab ui`'s `storesExchangeTouch` state (`../uiKit.ts` `Steps`): at the chest, both stores full, a stash item's sheet
// offers the exchange (pictured picked), and a tap on an inventory item makes it (`../uiExchange.ts`, #1144).
import { closeExchange, EXCHANGE_PLANT, exchangeByTouch, openExchange, pickByTouch } from '../uiExchange';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 35,
  async open(lab) {
    await openExchange(lab, true);
    await pickByTouch(lab);
  },
  close: closeExchange,
  check: exchangeByTouch,
  canary: caught(EXCHANGE_PLANT),
};
export default STATE;
