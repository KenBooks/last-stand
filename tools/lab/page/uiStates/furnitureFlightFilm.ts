// Same checks as furnitureFlight with 20 fps footage of each class's visitors.
import { flights } from './furnitureFlight';
import type { Steps } from '../uiKit';
const STATE: Steps = flights({
  order: 224,
  film: true,
});
export default STATE;
