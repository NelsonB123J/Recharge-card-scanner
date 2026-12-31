// NCC harmonised recharge code. Edit a line here if a network differs.
export const NETWORKS = { MTN: '*311*{pin}#', Airtel: '*311*{pin}#', Glo: '*311*{pin}#', '9mobile': '*311*{pin}#' };
export const PIN = { min: 10, max: 20 };
export const clean = v => String(v ?? '').replace(/[\s-]/g, '');
export const valid = v => new RegExp(`^\\d{${PIN.min},${PIN.max}}$`).test(v);
export const group = v => v.replace(/(\d{4})(?=\d)/g, '$1 ');
const KEY = 'recent-pins';
export const recent = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const remember = pin => { try { localStorage.setItem(KEY, JSON.stringify([pin, ...recent().filter(p => p !== pin)].slice(0, 3))); } catch {} };
export const forget = () => { try { localStorage.removeItem(KEY); } catch {} };
