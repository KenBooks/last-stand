// Run the bed checks, filming the whole rest on the Briar bed at 20 fps.
import { restState } from './furnitureRest';
import type { Steps } from '../uiKit';

const STATE: Steps = restState({
  order: 226,
  screen: '960x600@1',
  film: true,
});
export default STATE;
