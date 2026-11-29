// Screen shake (the pause menu's Settings' Advanced settings, #988): the camera's shake with blows and
// skills on or off, switched live (added shakes are left out: nothing compiles), kept in a cookie. On unless
// turned off; with the OS's reduced motion on and no choice kept, off until turned on.
import { readCookie, writeCookie } from './cookies';

const SHAKE_COOKIE = 'last-stand-screen-shake';
const reducedMotion = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const kept = typeof document === 'undefined' ? null : readCookie(SHAKE_COOKIE);
/** whether the camera shakes with blows and skills: the player's choice, else on (off with reduced motion) */
let shakeOn = kept === 'on' ? true : kept === 'off' ? false : !reducedMotion();

/** Whether the camera shakes with blows and skills (the setting). */
export const screenShakeOn = (): boolean => shakeOn;

/** The setting: the camera shaking with blows and skills or not, kept for the next visit. */
export function setScreenShake(on: boolean): void {
  shakeOn = on;
  writeCookie(SHAKE_COOKIE, on ? 'on' : 'off');
}
