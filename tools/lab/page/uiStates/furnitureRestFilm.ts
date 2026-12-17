// Run the bed checks, filming the whole rest on the Briar bed at 20 fps.
import { restState } from './furnitureRest';

export default restState({
  order: 562,
  screen: '960x600@1',
  film: true,
});
